import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { build } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'public');
const outHtmlPath = path.join(outDir, 'Bac3D_Studio_Offline.html');
// Copie servie par GitHub Pages : régénérée en même temps pour qu'elle ne dérive pas.
const pagesHtmlPath = path.join(rootDir, 'docs', 'application.html');

const typesSrc = fs.readFileSync(path.join(rootDir, 'src', 'lib', 'types.ts'), 'utf8');
const versionMatch = typesSrc.match(/APP_VERSION\s*=\s*'([^']+)'/);
const appVersion = versionMatch ? versionMatch[1] : '1.5';

const result = await build({
  root: rootDir,
  configFile: false,
  logLevel: 'warn',
  plugins: [react(), tailwindcss()],
  define: {
    __OFFLINE_BUILD__: 'true',
    'process.env.NODE_ENV': '"production"',
  },
  build: {
    write: false,
    minify: true,
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    rollupOptions: {
      input: path.join(rootDir, 'src', 'main.tsx'),
      output: {
        format: 'iife',
        name: 'Bac3DStudio',
        inlineDynamicImports: true,
      },
    },
  },
});

const outputs = Array.isArray(result) ? result : [result];
const jsParts = [];
const cssParts = [];

for (const out of outputs) {
  if (!('output' in out)) continue;
  for (const item of out.output) {
    if (item.type === 'chunk') {
      jsParts.push(item.code);
    } else if (item.type === 'asset' && item.fileName.endsWith('.css')) {
      cssParts.push(typeof item.source === 'string' ? item.source : Buffer.from(item.source).toString('utf8'));
    }
  }
}

if (jsParts.length === 0) {
  throw new Error('Aucun bundle JavaScript généré par Vite.');
}

const bundledCss = cssParts.join('\n').replace(/<\/style>/gi, '<\\/style>');
const bundledJs = jsParts.join('\n').replace(/<\/script>/gi, '<\\/script>');

const html = `<!doctype html>
<html lang="fr" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Bac3D Studio v${appVersion} — Édition Portable Hors-Ligne</title>
  <style>${bundledCss}</style>
</head>
<body class="bg-cad-bg text-slate-100 selection:bg-prusa-500 selection:text-white">
  <div id="root"></div>
  <script>${bundledJs}</script>
</body>
</html>
`;

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outHtmlPath, html, 'utf8');
fs.mkdirSync(path.dirname(pagesHtmlPath), { recursive: true });
fs.writeFileSync(pagesHtmlPath, html, 'utf8');
const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`Built 100% offline React bundle: ${outHtmlPath} (${kb} KB)`);
console.log(`Published Pages copy: ${pagesHtmlPath}`);
