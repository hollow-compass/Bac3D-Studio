#!/usr/bin/env node
/**
 * ============================================================================
 * CODE MAP GENERATOR — moteur générique, sans dépendance
 * ============================================================================
 *
 * Produit `codemap.md` : un index de navigation (tâche → fichier:ligne) qui
 * remplace l'exploration manuelle du dépôt pendant un audit.
 *
 *   node scripts/generate-codemap.cjs [options]
 *
 * Options :
 *   --root <dir>     racine du projet (défaut : auto-détection)
 *   --config <file>  config JSON (défaut : <root>/codemap.config.json, optionnelle)
 *   --out <file>     fichier de sortie (défaut : <root>/codemap.md)
 *   --check          n'écrit rien ; exit 1 si le fichier diffère (détection de dérive)
 *   --quiet          n'affiche que les avertissements
 *
 * Auto-détection : arborescence, LOC, points d'entrée, exports, sections,
 * blocs répétitifs, contrat DOM, commandes npm, docs, recettes de recherche.
 *
 * Surcharges via `codemap.config.json` (toutes optionnelles) :
 *   {
 *     "title":        "Code map — <projet>",
 *     "subtitle":     "phrase d'accroche",
 *     "exclude":      ["dist/**", "*.png"],
 *     "roles":        { "src/app.js": "rôle en une ligne" },
 *     "jumpTable":    [{ "task": "...", "file": "src/app.js", "token": "function foo(" }],
 *     "symbolRoles":  { "src/app.js": { "createFoo": "rôle de la fonction" } },
 *     "variants":     [{ "file": "src/app.js", "token": "state.zoneId === 'neck'",
 *                        "labels": { "neck": "Titre produit" } }],
 *     "invariants":   [{ "title": "...", "detail": "..." }],
 *     "flows":        ["ligne de flux", "..."],
 *     "notes":        ["ligne libre"],
 *     "entryPoints":  ["src/main.js"]
 *   }
 *
 * Aucune valeur de ligne n'est codée en dur : les ancres sont re-localisées à
 * chaque exécution, donc la carte ne peut pas mentir sur la position du code.
 * ============================================================================
 */

'use strict';

const fs = require('fs');
const path = require('path');

/* ------------------------------------------------------------------ arguments */

function parseArgs(argv) {
  const args = { root: null, config: null, out: null, check: false, quiet: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--root') args.root = argv[++i];
    else if (a === '--config') args.config = argv[++i];
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--check') args.check = true;
    else if (a === '--quiet') args.quiet = true;
    else if (a === '--help' || a === '-h') args.help = true;
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));

/* ------------------------------------------------------------------ utilitaires */

const EXTS = {
  code: ['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.vue', '.svelte', '.py', '.rs', '.go', '.cs', '.java', '.php', '.rb', '.kt', '.swift', '.c', '.cpp', '.h'],
  markup: ['.html', '.htm', '.astro'],
  style: ['.css', '.scss', '.less'],
  data: ['.json', '.yaml', '.yml', '.toml', '.xml'],
  doc: ['.md', '.txt'],
};

const DEFAULT_EXCLUDES = [
  'node_modules', 'dist', 'build', 'release', 'out', 'target', 'coverage',
  '.git', '.next', '.nuxt', '.svelte-kit', '.cache', '.vite', '__pycache__',
  '.venv', 'venv', 'env', '.idea', '.vscode', '.pytest_cache', 'vendor',
];

function exists(p) {
  try {
    fs.statSync(p);
    return true;
  } catch {
    return false;
  }
}

function readText(p) {
  try {
    return fs.readFileSync(p, 'utf8');
  } catch {
    return '';
  }
}

function readLines(p) {
  const raw = readText(p);
  if (!raw) return [];
  const lines = raw.split(/\r?\n/);
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

function findLine(lines, token, from = 0) {
  for (let i = from; i < lines.length; i++) if (lines[i].includes(token)) return i + 1;
  return 0;
}

function md(text) {
  return String(text == null ? '' : text).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function toPosix(p) {
  return p.split(path.sep).join('/');
}

/* --------------------------------------------------------------- racine/config */

function detectRoot() {
  if (args.root) return path.resolve(args.root);
  if (process.env.CODEMAP_ROOT) return path.resolve(process.env.CODEMAP_ROOT);
  const cwd = process.cwd();
  if (exists(path.join(cwd, 'package.json')) || exists(path.join(cwd, 'codemap.config.json'))) return cwd;
  // le moteur est souvent installé dans <root>/scripts/
  const guess = path.resolve(__dirname, '..');
  if (exists(path.join(guess, 'package.json')) || exists(path.join(guess, 'codemap.config.json'))) return guess;
  return cwd;
}

const ROOT = detectRoot();
const CONFIG_PATH = args.config
  ? path.resolve(ROOT, args.config)
  : path.join(ROOT, 'codemap.config.json');
const OUT_PATH = args.out ? path.resolve(ROOT, args.out) : path.join(ROOT, 'codemap.md');

const CONFIG = exists(CONFIG_PATH) ? safeJson(readText(CONFIG_PATH)) : {};
if (CONFIG && CONFIG.__parseError) {
  console.error(`⚠ ${path.basename(CONFIG_PATH)} illisible (${CONFIG.__parseError}) — génération sans surcharges.`);
}

function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch (e) {
    return { __parseError: e.message };
  }
}

/* ------------------------------------------------------------------ balayage */

/** Convertit un glob simple (« dir/** », « *.ext », « a*b ») en RegExp. */
function globToRegExp(pattern) {
  const body = pattern
    .split('**')
    .map((chunk) => chunk.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*'))
    .join('.*');
  return new RegExp('^' + body + '$');
}
function excluded(relPath, extra) {
  const parts = relPath.split('/');
  for (const e of DEFAULT_EXCLUDES) if (parts.includes(e)) return true;
  for (const pattern of extra) {
    if (pattern.startsWith('*.')) {
      if (relPath.endsWith(pattern.slice(1))) return true;
    } else if (pattern.endsWith('/**')) {
      if (relPath.startsWith(pattern.slice(0, -3))) return true;
    } else if (pattern.includes('*')) {
      const rx = globToRegExp(pattern);
      if (rx.test(relPath)) return true;
    } else if (relPath === pattern || relPath.startsWith(pattern + '/')) {
      return true;
    }
  }
  return false;
}

function classify(file) {
  const ext = path.extname(file).toLowerCase();
  if (EXTS.code.includes(ext)) return 'code';
  if (EXTS.markup.includes(ext)) return 'markup';
  if (EXTS.style.includes(ext)) return 'style';
  if (EXTS.data.includes(ext)) return 'data';
  if (EXTS.doc.includes(ext)) return 'doc';
  return null;
}

const LOCK_FILES = ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'composer.lock', 'Cargo.lock', 'poetry.lock'];

function walk(dir, extraExcludes, acc = []) {
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const e of entries) {
    if (e.name.startsWith('.') && e.name !== '.codemap') continue;
    const full = path.join(dir, e.name);
    const rel = toPosix(path.relative(ROOT, full));
    if (e.isDirectory()) {
      if (excluded(rel, extraExcludes)) continue;
      walk(full, extraExcludes, acc);
    } else if (e.isFile()) {
      if (excluded(rel, extraExcludes)) continue;
      if (LOCK_FILES.includes(e.name)) continue;
      // le fichier de sortie ne s'invente pas : il ferait dépendre la carte d'elle-même
      if (path.resolve(full) === path.resolve(OUT_PATH)) continue;
      const kind = classify(e.name);
      if (!kind) continue;
      acc.push({ rel, abs: full, kind, size: fs.statSync(full).size });
    }
  }
  return acc;
}

const files = walk(ROOT, CONFIG.exclude || []);
for (const f of files) {
  f.lines = readLines(f.abs).length;
  f.nonEmpty = readLines(f.abs).filter((l) => l.trim()).length;
}
const codeFiles = files.filter((f) => f.kind === 'code');
const htmlFiles = files.filter((f) => f.kind === 'markup');

/* -------------------------------------------------------------- package.json */

const pkgPath = path.join(ROOT, 'package.json');
const pkg = exists(pkgPath) ? safeJson(readText(pkgPath)) : {};

const projectName = CONFIG.title || (pkg.name ? `Code map — ${pkg.name}` : `Code map — ${path.basename(ROOT)}`);

/* --------------------------------------------------- structure des fichiers */

function topLevelDecls(lines) {
  const out = [];
  lines.forEach((l, idx) => {
    let m = l.match(/^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+(\w+)/);
    if (m) return out.push({ name: m[1], kind: 'function', line: idx + 1 });
    m = l.match(/^(?:export\s+)?(?:abstract\s+)?class\s+(\w+)/);
    if (m) return out.push({ name: m[1], kind: 'class', line: idx + 1 });
    m = l.match(/^(?:export\s+)?(?:const|let|var)\s+(\w+)/);
    if (m) return out.push({ name: m[1], kind: 'const', line: idx + 1 });
    m = l.match(/^(?:export\s+)?(?:public\s+|private\s+|protected\s+|static\s+|async\s+)*def\s+(\w+)/);
    if (m) return out.push({ name: m[1], kind: 'def', line: idx + 1 });
    m = l.match(/^(?:export\s+)?interface\s+(\w+)/);
    if (m) return out.push({ name: m[1], kind: 'interface', line: idx + 1 });
    m = l.match(/^(?:export\s+)?type\s+(\w+)/);
    if (m) return out.push({ name: m[1], kind: 'type', line: idx + 1 });
  });
  return out;
}

/**
 * Toutes les déclarations, quelle que soit l'indentation (1re occurrence gagne).
 * Couvre : fonctions, classes, constantes, arrow functions et **méthodes de classe**.
 */
const KEYWORD_LIKE = new Set(['if', 'for', 'while', 'switch', 'catch', 'return', 'do', 'else', 'function', 'new']);

function allDecls(lines) {
  const map = new Map();
  const push = (name, kind, line) => {
    if (KEYWORD_LIKE.has(name)) return;
    if (!map.has(name)) map.set(name, []);
    map.get(name).push({ name, kind, line });
  };
  lines.forEach((l, idx) => {
    const indent = l.length - l.trimStart().length;
    if (indent > 12) return;
    let m;
    if ((m = l.match(/^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+(\w+)/))) push(m[1], 'function', idx + 1);
    else if ((m = l.match(/^\s*(?:export\s+)?(?:abstract\s+)?class\s+(\w+)/))) push(m[1], 'class', idx + 1);
    else if ((m = l.match(/^\s*(?:export\s+)?(?:const|let|var)\s+(\w+)\s*(?::\s*[^=]+?)?\s*=/))) push(m[1], 'const', idx + 1);
    else if (
      (m = l.match(
        /^\s*(?:export\s+)?(?:public\s+|private\s+|protected\s+|static\s+|readonly\s+|override\s+|abstract\s+|async\s+)*(\w+)\s*(?:=\s*)?(?:<[^>]*>)?\s*\((.*)\)\s*(?::\s*[^{]+?)?\s*(?:=>\s*)?\{/
      ))
    )
      push(m[1], 'method', idx + 1);
    else if (
      // signature multi-lignes : `public applyTool(` … `): void {`
      (m = l.match(
        /^\s*(?:export\s+)?(?:public\s+|private\s+|protected\s+|static\s+|readonly\s+|override\s+|abstract\s+|async\s+)*(\w+)\s*(?:=\s*)?(?:<[^>]*>)?\s*\($/
      ))
    )
      push(m[1], 'method', idx + 1);
  });
  return map;
}

/** Choisit la meilleure déclaration pour un nom : fonction > classe > const > méthode. */
function pickSymbol(map, name) {
  const list = map.get(name);
  if (!list || !list.length) return null;
  const rank = { function: 0, class: 1, const: 2, method: 3 };
  return [...list].sort((a, b) => (rank[a.kind] ?? 9) - (rank[b.kind] ?? 9) || a.line - b.line)[0];
}

/**
 * Bannières de section : plusieurs formats acceptés.
 *   /** ==== TITRE ==== * /     (bloc = ou -)
 *   // ==== TITRE ====
 *   // ---- TITRE ----
 *   // ## TITRE
 *   # ==== TITRE ====
 */
function extractSections(lines, isStyle = false) {
  const out = [];
  const ruleRe = /^\s*(?:\/\*|\*|\/\/|#)?\s*([=\-#~]{4,})\s*$/;
  const singleRe = /^\s*(?:\/\/|#|\*)\s*([=\-~#]{3,})\s+([^=\-~#][^=]*?)\s+[=\-~#]{3,}\s*$/;
  const cssRe = /^\s*\/\*\s*(.+?)\s*\*\/\s*$/;

  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (isStyle) {
      const css = l.match(cssRe);
      if (css) {
        const t = css[1].trim();
        if (t && t.length <= 90 && !/^[=\-#~*\/]+$/.test(t)) out.push({ title: t, line: i + 1 });
        continue;
      }
    }
    const single = l.match(singleRe);
    if (single) {
      out.push({ title: single[2].trim(), line: i + 1 });
      continue;
    }
    if (!ruleRe.test(l)) continue;
    const next = lines[i + 1] || '';
    const title = next.match(/^\s*(?:\*|\/\/|#)?\s*([^\s].*?)\s*$/);
    if (!title) continue;
    const t = title[1].trim();
    if (!t || /^[=\-#~*\/]+$/.test(t) || t.length > 90) continue;
    const after = lines[i + 2] || '';
    const closes = ruleRe.test(after) || /^\s*\*\/\s*$/.test(after);
    if (!closes) continue;
    out.push({ title: t, line: i + 1 });
  }
  const seen = new Set();
  return out.filter((s) => {
    const key = `${s.line}:${s.title}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function extractExports(lines) {
  const names = new Set();
  lines.forEach((l) => {
    let m = l.match(/^\s*export\s+(?:default\s+)?(?:async\s+)?function\s+(\w+)/);
    if (m) return void names.add(m[1]);
    m = l.match(/^\s*export\s+(?:default\s+)?(?:abstract\s+)?class\s+(\w+)/);
    if (m) return void names.add(m[1]);
    m = l.match(/^\s*export\s+(?:const|let|var)\s+(\w+)/);
    if (m) return void names.add(m[1]);
    m = l.match(/^\s*export\s*\{([^}]+)\}/);
    if (m) {
      m[1].split(',').map((s) => s.trim().split(/\s+as\s+/).pop()).filter(Boolean).forEach((s) => names.add(s));
      return;
    }
    m = l.match(/^\s*module\.exports\s*=\s*\{([^}]+)\}/);
    if (m) {
      m[1].split(',').map((s) => s.trim().split(':')[0].trim()).filter(Boolean).forEach((s) => names.add(s));
    }
  });
  return [...names];
}

/**
 * Blocs répétitifs : groupes de ≥3 branches `if (X === 'k')` sur la même clé.
 * Détecte les tables de variantes (zones × modes, types de plan, etc.).
 */
function extractBranchGroups(lines) {
  const hits = [];
  lines.forEach((l, idx) => {
    const m = l.match(/(?:^|\}\s*else\s+if\s*\(|\bif\s*\()\s*([\w.]+)\s*===\s*'([^']+)'/);
    if (!m) return;
    hits.push({ key: m[1], value: m[2], line: idx + 1 });
  });
  const groups = new Map();
  hits.forEach((h) => {
    const k = h.key;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(h);
  });
  const out = [];
  for (const [key, list] of groups) {
    if (list.length < 3) continue;
    out.push({ key, list });
  }
  return out.sort((a, b) => b.list.length - a.list.length);
}

/* ------------------------------------------------------------- contrat DOM */

function extractHtmlIds(lines) {
  const out = [];
  lines.forEach((l, idx) => {
    const re = /id="([^"]+)"/g;
    let m;
    while ((m = re.exec(l)) !== null) out.push({ id: m[1], line: idx + 1 });
  });
  return out;
}

function extractIdUsages(lines) {
  const map = new Map();
  lines.forEach((l, idx) => {
    const re = /getElementById\(\s*['"]([^'"]+)['"]\s*\)/g;
    let m;
    while ((m = re.exec(l)) !== null) if (!map.has(m[1])) map.set(m[1], idx + 1);
  });
  return map;
}

function extractIndirectUsages(lines) {
  const templates = [];
  const selectors = new Map();
  lines.forEach((l, idx) => {
    const t = /getElementById\(\s*`([^`]+)`\s*\)/g;
    let m;
    while ((m = t.exec(l)) !== null) templates.push({ pattern: m[1], line: idx + 1 });
    const s = /querySelector(?:All)?\(\s*['"]#([\w-]+)/g;
    while ((m = s.exec(l)) !== null) if (!selectors.has(m[1])) selectors.set(m[1], idx + 1);
  });
  return { templates, selectors };
}

function extractCssRefs(lines) {
  const map = new Map();
  lines.forEach((l, idx) => {
    const re = /url\(#([\w-]+)\)/g;
    let m;
    while ((m = re.exec(l)) !== null) if (!map.has(m[1])) map.set(m[1], idx + 1);
  });
  return map;
}

/**
 * Références DOM dynamiques, deux cas précis seulement :
 *  - chaîne passée à un appel `getElementById(...)` (y compris ternaires) ;
 *  - valeur d'une propriété `*Id` / `*Ids` / `*Key` / `*Selector` (ex. `sliderId: 'slider-intensity'`).
 * Toute autre chaîne (imports, classes CSS, énumérations) n'est PAS un id.
 */
function extractDomCallRefs(lines) {
  const map = new Map();
  lines.forEach((l, idx) => {
    const callRe = /getElementById\(([^)]*)\)/g;
    let c;
    while ((c = callRe.exec(l)) !== null) {
      const args = c[1];
      // ternaire : seules les branches « résultat » sont des ids
      // (`cond === 'x' ? 'btn-a' : 'btn-b'` → 'x' n'est pas un id)
      const candidates = args.includes('?')
        ? args
            .slice(args.indexOf('?') + 1)
            .split(':')
        : [args];
      for (const cand of candidates) {
        const strRe = /['"]([a-z][a-z0-9-]{2,})['"]/g;
        let s;
        while ((s = strRe.exec(cand)) !== null) if (!map.has(s[1])) map.set(s[1], idx + 1);
      }
    }
  });
  return map;
}

function extractPropRefs(lines) {
  const map = new Map();
  lines.forEach((l, idx) => {
    const re = /\b(\w*(?:Id|Ids|Key|Selector))\s*:\s*['"]([a-z][a-z0-9-]{2,})['"]/g;
    let m;
    while ((m = re.exec(l)) !== null) if (!map.has(m[2])) map.set(m[2], idx + 1);
  });
  return map;
}

function templateMatches(pattern, id) {
  const rx = new RegExp(
    '^' + pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\$\\\{[^}]*\\\}/g, '.*') + '$'
  );
  return rx.test(id);
}

/** Fichier de consignes du projet (source de vérité pour l'environnement d'exécution). */
function findAgentNotes() {
  for (const name of ['AGENTS.md', 'agents.md', 'CLAUDE.md', 'GEMINI.md']) {
    const p = path.join(ROOT, name);
    if (exists(p)) return { name, lines: readLines(p) };
  }
  return null;
}

/** Extraits du fichier de consignes qui concernent l'exécution des scripts. */
function extractExecNotes(lines) {
  const out = [];
  lines.forEach((l) => {
    let t = l.trim();
    if (!t || t.length > 240) return;
    t = t.replace(/^#{1,6}\s*/, ''); // on garde les titres : la règle y est souvent
    t = t.replace(/^[-*]\s+/, '').replace(/^\d+[.)]\s+/, '');
    t = t.trim();
    if (!t) return;
    if (!/npm|npx|yarn|pnpm|bun|node_modules|node\s+node_/i.test(t)) return;
    if (!out.includes(t)) out.push(t);
  });
  return out.slice(0, 6);
}

/* ------------------------------------------------------------------ writing */

const out = [];
const w = (s = '') => out.push(s);
const warnings = [];

/* --- §0 en-tête ------------------------------------------------------------ */

w(`# ${projectName}`);
w();
w('> Généré par `scripts/generate-codemap.cjs` — **ne pas éditer à la main**.');
w(
  CONFIG.subtitle ||
    '> Objectif : répondre en 1 lecture à « où est la logique X ? », sans explorer le dépôt.'
);
w();
w('| Section | Quand l’ouvrir |');
w('| --- | --- |');
w('| §1 Table d’ancrage | « Où modifier X ? » — réponse directe tâche → fichier:ligne |');
w('| §2 Inventaire | Comprendre la répartition des fichiers et leur taille |');
w('| §3 Commandes | Lancer dev / build / test |');
w('| §4 Points d’entrée | Comprendre le démarrage et le flux principal |');
w('| §5 Fichiers volumineux | Naviguer dans les gros fichiers (structure interne) |');
w('| §6 Blocs répétitifs | Tables de variantes (zone × mode, types, etc.) |');
w('| §7 API & DOM | Symboles exportés, contrat avec le HTML |');
w('| §8 Docs | Ce qui est déjà documenté |');
w('| §9 Invariants | Ne pas casser une règle métier |');
w('| §10 Recettes | Chercher plus vite qu’en lisant |');
w();

/* --- §1 table d'ancrage ---------------------------------------------------- */

w('## 1. Table d’ancrage (tâche → fichier:ligne)');
w();
const jumpTable = CONFIG.jumpTable || [];
if (jumpTable.length) {
  w('Les lignes sont re-localisées à chaque génération : si une ancre bouge, la ligne réelle est réécrite ici.');
  w();
  w('| Tâche d’audit | Fichier | Ligne | Ancre (recherche exacte) |');
  w('| --- | --- | --- | --- |');
  for (const row of jumpTable) {
    const target = path.join(ROOT, row.file);
    if (!exists(target)) {
      warnings.push(`Ancre : fichier introuvable ${row.file}`);
      w(`| ${md(row.task)} | \`${row.file}\` | ⚠ | \`${md(row.token)}\` |`);
      continue;
    }
    const lines = readLines(target);
    const line = findLine(lines, row.token);
    if (!line) warnings.push(`Ancre introuvable : « ${row.token} » dans ${row.file}`);
    w(`| ${md(row.task)} | \`${row.file}\` | ${line || '⚠ introuvable'} | \`${md(row.token)}\` |`);
  }
} else {
  w('_Aucune ancre curée : ajouter `jumpTable` dans `codemap.config.json`._');
}
w();

/* --- §2 inventaire --------------------------------------------------------- */

w('## 2. Inventaire');
w();
const byDir = new Map();
for (const f of files) {
  const dir = f.rel.includes('/') ? f.rel.slice(0, f.rel.lastIndexOf('/')) : '.';
  if (!byDir.has(dir)) byDir.set(dir, []);
  byDir.get(dir).push(f);
}
w('| Dossier | Fichiers | Lignes | Contenu |');
w('| --- | --- | --- | --- |');
for (const [dir, list] of [...byDir].sort((a, b) => b[1].length - a[1].length)) {
  const loc = list.reduce((s, f) => s + f.lines, 0);
  const roles = list
    .map((f) => `${f.rel.split('/').pop()}${CONFIG.roles && CONFIG.roles[f.rel] ? '' : ''}`)
    .slice(0, 6)
    .join(', ');
  const more = list.length > 6 ? `, +${list.length - 6}` : '';
  w(`| \`${dir}\` | ${list.length} | ${loc} | ${md(roles + more)} |`);
}
w();
const totalLoc = files.reduce((s, f) => s + f.lines, 0);
w(`Total : **${files.length} fichiers**, **${totalLoc} lignes**.`);
w();
const biggest = [...files].sort((a, b) => b.lines - a.lines).slice(0, 10);
w('| Fichier | Lignes | Rôle |');
w('| --- | --- | --- |');
for (const f of biggest) {
  const role = (CONFIG.roles && CONFIG.roles[f.rel]) || autoRole(f);
  w(`| \`${f.rel}\` | ${f.lines} | ${md(role)} |`);
}
w();

/* --- §3 commandes ---------------------------------------------------------- */

w('## 3. Commandes');
w();
if (pkg.scripts && Object.keys(pkg.scripts).length) {
  w('| Script | Commande |');
  w('| --- | --- |');
  for (const [k, v] of Object.entries(pkg.scripts)) w(`| \`${k}\` | \`${md(v)}\` |`);
  w();
  const notes = findAgentNotes();
  const exec = notes ? extractExecNotes(notes.lines) : [];
  w('> **Comment lancer ces commandes dépend de l’environnement** : la règle fait foi dans le');
  w('> fichier de consignes du projet, pas ici.');
  w();
  if (notes) {
    w(`> Extraits de \`${notes.name}\` :`);
    w('>');
    for (const line of exec) w(`> - ${md(line)}`);
    if (!exec.length) w('> - (aucun extrait sur npm / npx / yarn / pnpm dans ce fichier)');
  } else {
    w('> Aucun fichier de consignes détecté (`AGENTS.md`, `CLAUDE.md`…) : vérifier comment lancer les scripts.');
  }
  w();
} else {
  w('_Aucun `package.json` trouvé : commandes manuelles._');
}
w();
if (pkg.dependencies && Object.keys(pkg.dependencies).length) {
  w('Dépendances : ' + Object.entries(pkg.dependencies).map(([k, v]) => `\`${k}@${v}\``).join(', ') + '.');
  w();
}
if (pkg.devDependencies && Object.keys(pkg.devDependencies).length) {
  w('Dev : ' + Object.entries(pkg.devDependencies).map(([k, v]) => `\`${k}@${v}\``).join(', ') + '.');
  w();
}

/* --- §4 points d'entrée ---------------------------------------------------- */

w('## 4. Points d’entrée & flux');
w();
const entryFiles = [];
const pushEntry = (rel, why) => {
  const f = files.find((x) => x.rel === rel);
  if (f) entryFiles.push({ rel, why });
};
if (CONFIG.entryPoints) CONFIG.entryPoints.forEach((e) => pushEntry(e, 'config'));
if (pkg.main) pushEntry(toPosix(pkg.main), 'package.json → main');
if (pkg.module) pushEntry(toPosix(pkg.module), 'package.json → module');
if (pkg.bin) {
  (typeof pkg.bin === 'string' ? [pkg.bin] : Object.values(pkg.bin)).forEach((b) => pushEntry(toPosix(b), 'package.json → bin'));
}
['src/main.js', 'src/main.ts', 'src/index.js', 'src/index.ts', 'src/app.js', 'src/bootstrap.js', 'index.js', 'main.js', 'electron/main.cjs', 'electron/main.js', 'server.js', 'app.py', 'main.py'].forEach((e) => pushEntry(e, 'nom conventionnel'));
const seenEntry = new Set();
w('| Fichier | Lignes | Rôle |');
w('| --- | --- | --- |');
for (const e of entryFiles) {
  if (seenEntry.has(e.rel)) continue;
  seenEntry.add(e.rel);
  const f = files.find((x) => x.rel === e.rel);
  w(`| \`${e.rel}\` | ${f ? f.lines : '?'} | ${md(e.why)} |`);
}
w();
if (CONFIG.flows && CONFIG.flows.length) {
  for (const line of CONFIG.flows) w(line);
  w();
} else {
  w('_Flux principal non documenté : ajouter `flows` dans `codemap.config.json`._');
  w();
}

/* --- §5 fichiers volumineux ------------------------------------------------ */

const BIG = 400;
w('## 5. Fichiers volumineux (structure interne)');
w();
const bigFiles = [...files]
  .filter((f) => (f.kind === 'code' || f.kind === 'style') && f.lines > BIG)
  .sort((a, b) => b.lines - a.lines);
if (bigFiles.length) {
  w(`Seuil : **> ${BIG} lignes**. C’est là que l’exploration coûte le plus cher.`);
  w();
  for (const f of bigFiles) {
    // le moteur lui-même n'est pas du code produit : on ne l'inventorie pas
    if (/generate-codemap\.c?js$/.test(f.rel)) continue;
    const lines = readLines(f.abs);
    w(`### \`${f.rel}\` — ${f.lines} lignes`);
    w();
    const sections = extractSections(lines, f.kind === 'style');
    if (sections.length) {
      w('| Section | Ligne |');
      w('| --- | --- |');
      sections.forEach((s) => w(`| ${md(s.title)} | ${s.line} |`));
      w();
    }
    const decls = topLevelDecls(lines).filter((d) => d.kind !== 'const');
    const symbolRoles = (CONFIG.symbolRoles && CONFIG.symbolRoles[f.rel]) || {};
    const curated = CONFIG.symbols && CONFIG.symbols[f.rel];
    if (curated && curated.length) {
      const all = allDecls(lines);
      w('| Symbole | Ligne | Rôle |');
      w('| --- | --- | --- |');
      for (const name of curated) {
        const d = pickSymbol(all, name);
        if (!d) {
          warnings.push(`Symbole introuvable : ${name} dans ${f.rel}`);
          w(`| \`${name}\` | ⚠ | ${md(symbolRoles[name] || '')} |`);
          continue;
        }
        w(`| \`${name}\` | ${d.line} | ${md(symbolRoles[name] || '')} |`);
      }
      w();
    } else if (decls.length) {
      w('| Symbole | Ligne | Rôle |');
      w('| --- | --- | --- |');
      decls.slice(0, 40).forEach((d) => {
        const role = symbolRoles[d.name] || '';
        w(`| \`${d.name}\` | ${d.line} | ${md(role)} |`);
      });
      if (decls.length > 40) w(`| _+${decls.length - 40} autres_ | | |`);
      w();
    }
  }
} else {
  w(`Aucun fichier de code ne dépasse ${BIG} lignes.`);
  w();
}

/* --- §6 blocs répétitifs --------------------------------------------------- */

w('## 6. Blocs répétitifs (tables de variantes)');
w();
const branchGroups = [];
for (const f of codeFiles) {
  const lines = readLines(f.abs);
  for (const g of extractBranchGroups(lines)) branchGroups.push({ file: f.rel, ...g });
}
if (branchGroups.length) {
  w('| Fichier | Clé | Occurrences | Lignes |');
  w('| --- | --- | --- | --- |');
  for (const g of branchGroups.slice(0, 12)) {
    const first = g.list[0].line;
    const last = g.list[g.list.length - 1].line;
    w(`| \`${g.file}\` | \`${g.key}\` | ${g.list.length} | ${first}–${last} |`);
  }
  w();
  w('Premier niveau de chaque table :');
  w();
  for (const g of branchGroups.slice(0, 4)) {
    w(`- \`${g.file}\` → \`${g.key}\` : ` + g.list.map((h) => `\`${h.value}\`@${h.line}`).join(', '));
  }
  w();
} else {
  w('_Aucune table de variantes détectée._');
  w();
}

/* --- §7 API & DOM ---------------------------------------------------------- */

w('## 7. API & DOM');
w();
w('| Module | Lignes | Exports |');
w('| --- | --- | --- |');
for (const f of codeFiles) {
  const ex = extractExports(readLines(f.abs));
  if (!ex.length) continue;
  const role = (CONFIG.roles && CONFIG.roles[f.rel]) || '';
  w(`| \`${f.rel}\` | ${f.lines} | ${md(ex.join(', '))}${role ? ' — ' + role : ''} |`);
}
w();
if (htmlFiles.length) {
  // plusieurs fichiers HTML (ex. .astro) : documenter celui qui porte le plus d'ids
  const ranked = htmlFiles
    .map((f) => ({ f, lines: readLines(f.abs) }))
    .map((x) => ({ ...x, ids: extractHtmlIds(x.lines) }))
    .sort((a, b) => b.ids.length - a.ids.length);
  const html = ranked[0].f;
  const htmlLines = ranked[0].lines;
  const ids = ranked[0].ids;
  const cssRefs = extractCssRefs(htmlLines);

  // usages JS : par fichier (les lignes doivent être relatives au fichier).
  // Le périmètre par défaut exclut `scripts/` (recettes, générateurs) pour éviter
  // les faux positifs : ces fichiers citent des ids sans les piloter.
  const domScan = CONFIG.domScan
    ? codeFiles.filter((f) => CONFIG.domScan.some((d) => f.rel === d || f.rel.startsWith(d.replace(/\/$/, '') + '/')))
    : codeFiles.filter((f) => !/(^|\/)scripts\//.test(f.rel) && !/codemap/i.test(f.rel));
  const usages = new Map(); // id -> { file, line, kind }
  for (const f of domScan) {
    const lines = readLines(f.abs);
    const stat = extractIdUsages(lines);
    const indirect = extractIndirectUsages(lines);
    const domCalls = extractDomCallRefs(lines);
    const propRefs = extractPropRefs(lines);
    const record = (id, line, kind) => {
      if (!usages.has(id)) usages.set(id, { file: f.rel, line, kind });
    };
    for (const [id, line] of stat) record(id, line, 'static');
    for (const t of indirect.templates) {
      for (const { id } of ids) if (templateMatches(t.pattern, id)) record(id, t.line, 'tpl');
    }
    for (const [id, line] of indirect.selectors) record(id, line, 'sel');
    for (const [id, line] of domCalls) record(id, line, 'dyn');
    for (const [id, line] of propRefs) record(id, line, 'prop');
  }

  w(`### Contrat DOM — \`${html.rel}\` (${ids.length} ids)`);
  w();
  w('Mode d’accès : (rien) = `getElementById()` direct ; `~tpl` = id par gabarit ; `~sel` = sélecteur CSS ;');
  w('`~dyn` = id calculé dans l’appel ; `~prop` = valeur d’une propriété `*Id`/`*Key` ; `~svg` = référence SVG/CSS ;');
  w('`—` = id non piloté par le JS.');
  w();
  w('| id | HTML | JS |');
  w('| --- | --- | --- |');
  for (const { id, line } of ids.sort((a, b) => a.id.localeCompare(b.id))) {
    const u = usages.get(id);
    const svg = cssRefs.get(id);
    const ref = u ? `${u.file}:${u.line}${u.kind === 'static' ? '' : ' ~' + u.kind}` : svg ? `~svg@${svg}` : '—';
    w(`| \`${id}\` | ${line} | ${ref} |`);
  }
  w();
  const htmlIdSet = new Set(ids.map((h) => h.id));
  // orphelins = vraies recherches DOM dont la cible n'existe pas dans le HTML
  const DOM_LOOKUP = new Set(['static', 'tpl', 'sel', 'dyn']);
  const orphans = [...usages.entries()].filter(([id, u]) => DOM_LOOKUP.has(u.kind) && !htmlIdSet.has(id));
  if (orphans.length) {
    w('**Ids recherchés par le JS mais absents du HTML** (recherche sans effet : oubli, ou contrôle d’absence volontaire) :');
    w();
    for (const [id, u] of orphans) w(`- \`${id}\` → \`${u.file}:${u.line}\``);
    w();
  } else {
    w('Aucune recherche DOM ne cible un id absent du HTML.');
    w();
  }
} else {
  w('_Aucun fichier HTML détecté : pas de contrat DOM._');
  w();
}

/* --- §8 docs --------------------------------------------------------------- */

w('## 8. Docs existantes');
w();
const docs = files.filter((f) => f.kind === 'doc');
if (docs.length) {
  w('| Document | Lignes |');
  w('| --- | --- |');
  for (const d of docs.sort((a, b) => b.lines - a.lines)) w(`| \`${d.rel}\` | ${d.lines} |`);
} else {
  w('_Aucun document Markdown._');
}
w();

/* --- §9 invariants --------------------------------------------------------- */

w('## 9. Invariants (à ne pas casser)');
w();
if (CONFIG.invariants && CONFIG.invariants.length) {
  w('| Invariant | Détail |');
  w('| --- | --- |');
  for (const i of CONFIG.invariants) w(`| ${md(i.title)} | ${md(i.detail)} |`);
} else {
  w('_Aucun invariant curé : ajouter `invariants` dans `codemap.config.json`._');
  w();
  const auto = [];
  if (pkg.scripts && pkg.scripts.test) auto.push(['Test', `\`${pkg.scripts.test}\` doit passer avant toute livraison.`]);
  if (pkg.scripts && pkg.scripts.build) auto.push(['Build', `\`${pkg.scripts.build}\` régénère les bundles (\`dist/\`).`]);
  if (auto.length) {
    w('Règles déduites des scripts :');
    w();
    for (const [t, d] of auto) w(`- **${t}** : ${d}`);
    w();
  }
}
if (CONFIG.notes && CONFIG.notes.length) {
  for (const n of CONFIG.notes) w(n);
  w();
}

/* --- §10 recettes ---------------------------------------------------------- */

// Les recettes suivent ce que le projet contient réellement : extensions des fichiers de
// code inventoriés et dossiers présents (`electron` n'existe pas dans tous les projets).
const recipeDirs = ['src', 'scripts', 'electron'].filter((d) => exists(path.join(ROOT, d)));
const recipeBase = recipeDirs.includes('src') ? 'src' : '.';
const recipeExts = [...new Set(codeFiles.map((f) => path.extname(f.rel)).filter(Boolean))].sort();
const recipeCodeExts = recipeExts.length ? recipeExts : ['.js'];
const psExts = recipeCodeExts.map((e) => `*${e}`).join(',');
const grepExts = recipeCodeExts.map((e) => `--include="*${e}"`).join(' ');
const findExts = [...new Set([...recipeCodeExts, ...EXTS.markup, ...EXTS.style])].map((e) => `-name "*${e}"`).join(' -o ');
const findDirs = recipeDirs.length ? recipeDirs.join(' ') : '.';
const psFilter = recipeBase === '.' ? " | Where-Object { $_.FullName -notmatch 'node_modules|dist|build' }" : '';
const psGrep = (pattern) =>
  `Get-ChildItem -Path ${recipeBase} -Recurse -File -Include ${psExts}${psFilter} | Select-String -Pattern "${pattern}"`;

w('## 10. Recettes de recherche');
w();
w('```powershell');
w('# Top 10 des fichiers les plus longs');
w('Get-ChildItem -Recurse -File -Include *.js,*.ts,*.jsx,*.tsx,*.html,*.css | Where-Object { $_.FullName -notmatch "node_modules|\\\\dist\\\\|\\\\build\\\\" } | ForEach-Object { [pscustomobject]@{ File = $_.FullName.Replace((Get-Location).Path + "\\",""); Lines = (Get-Content $_.FullName | Measure-Object -Line).Lines } } | Sort-Object Lines -Descending | Select-Object -First 10 | Format-Table -AutoSize');
w();
w('# Toutes les fonctions exportées');
w(psGrep('^export (function|const|class)'));
w();
w('# TODO / FIXME');
w(psGrep('TODO|FIXME|XXX'));
w();
w('# console.log résiduels');
w(psGrep('console\\.(log|debug)'));
w();
w('# Après toute modif structurelle : régénérer la carte');
w('node scripts/generate-codemap.cjs');
w('```');
w();
w('Équivalents POSIX (Linux / macOS / conteneurs) :');
w();
w('```bash');
w('# Top 10 des fichiers les plus longs');
w(`find ${findDirs} -type f \\( ${findExts} \\) -not -path "*/node_modules/*" -exec wc -l {} + | sort -rn | head -11`);
w();
w('# Symboles exportés');
w(`grep -rnE "^export (function|const|class)" ${findDirs} ${grepExts}`);
w();
w('# TODO / FIXME');
w(`grep -rnE "TODO|FIXME|XXX" ${findDirs} ${grepExts}`);
w();
w('# console.log résiduels');
w(`grep -rnE "console\\.(log|debug)" ${findDirs} ${grepExts}`);
w();
w('# Après toute modif structurelle : régénérer la carte');
w('node scripts/generate-codemap.cjs');
w('```');
w();

/* --- pied ------------------------------------------------------------------ */

w('---');
w();
w(
  `Carte générée à partir de ${files.length} fichiers (${totalLoc} lignes). ` +
    'Les ancres sont re-localisées à chaque exécution.'
);
w('Régénérer : `node scripts/generate-codemap.cjs` — surcharges : `codemap.config.json`.');

/* ------------------------------------------------------------------ écriture */

const content = out.join('\n');
if (args.check) {
  const current = exists(OUT_PATH) ? readText(OUT_PATH) : '';
  if (current !== content) {
    console.error(`✗ ${path.basename(OUT_PATH)} hors date — relancer : node scripts/generate-codemap.cjs`);
    process.exitCode = 1;
  } else {
    console.log(`✓ ${path.basename(OUT_PATH)} à jour.`);
  }
} else {
  fs.writeFileSync(OUT_PATH, content, 'utf8');
  if (!args.quiet) {
    console.log(
      `${path.basename(OUT_PATH)} écrit : ${out.length} lignes, ${files.length} fichiers, ${jumpTable.length} ancres.`
    );
  }
}
if (warnings.length) {
  console.log(`${warnings.length} avertissement(s) :`);
  for (const wn of warnings) console.log(`  ! ${wn}`);
}

/* --------------------------------------------------------------- rôle auto */

function autoRole(f) {
  const n = f.rel.toLowerCase();
  if (/(^|\/)main\.(c?js|ts|py)$/.test(n)) return 'Point d’entrée';
  if (/test|spec/.test(n)) return 'Tests';
  if (/config/.test(n)) return 'Configuration';
  if (/\.html?$/.test(n)) return 'Markup / DOM';
  if (/\.css$/.test(n)) return 'Styles';
  if (/\.json$/.test(n)) return 'Données';
  if (/\.md$/.test(n)) return 'Documentation';
  return 'à documenter dans `codemap.config.json` (roles)';
}
