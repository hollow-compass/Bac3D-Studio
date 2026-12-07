import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Écrit release/SHA256SUMS.txt pour l'exécutable livré.
// À lancer APRÈS la compilation (release/Creer_Bac3D_Portable.bat) : le pack se prépare
// avant la compilation, l'empreinte ne peut donc pas être figée par prepare-release.

const root = path.resolve(import.meta.dirname, '..');
const releaseDir = path.join(root, 'release');
const typesSrc = fs.readFileSync(path.join(root, 'src', 'lib', 'types.ts'), 'utf8');
const version =
  typesSrc.match(/APP_VERSION\s*=\s*'([^']+)'/)?.[1] ??
  JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;

const exePath = path.join(releaseDir, `Bac3D_Studio_v${version}.exe`);
if (!fs.existsSync(exePath)) {
  console.error(`Exécutable absent : ${exePath}`);
  console.error('Compiler le pack (release/Creer_Bac3D_Portable.bat), puis relancer.');
  process.exit(1);
}

const walk = (target) =>
  fs.statSync(target).isDirectory()
    ? fs.readdirSync(target).flatMap((entry) => walk(path.join(target, entry)))
    : [target];
const newestSource = Math.max(
  ...walk(path.join(root, 'src')).map((file) => fs.statSync(file).mtimeMs),
  fs.statSync(path.join(root, 'public', 'Bac3D_Studio_Offline.html')).mtimeMs,
);
if (fs.statSync(exePath).mtimeMs < newestSource) {
  console.warn(
    '[ATTENTION] L’exécutable est plus ancien que les sources : recompilez avant de publier cette empreinte.',
  );
}

const hash = crypto.createHash('sha256').update(fs.readFileSync(exePath)).digest('hex');
const sumsPath = path.join(releaseDir, 'SHA256SUMS.txt');
fs.writeFileSync(sumsPath, `${hash}  ${path.basename(exePath)}\n`, 'utf8');
console.log(`${hash}  ${path.basename(exePath)}`);
console.log(`Écrit : ${sumsPath}`);
