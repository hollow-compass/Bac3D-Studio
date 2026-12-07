import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const releaseDir = path.join(root, 'release');
fs.mkdirSync(releaseDir, { recursive: true });
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const typesSrc = fs.readFileSync(path.join(root, 'src', 'lib', 'types.ts'), 'utf8');
const appVersion = typesSrc.match(/APP_VERSION\s*=\s*'([^']+)'/)?.[1] ?? pkg.version;
const releaseNotes = path.join(root, 'RELEASE_NOTES.md');
const copyIfDifferent = (source, destination) => {
  if (!fs.existsSync(source)) return;
  if (path.resolve(source).toLowerCase() !== path.resolve(destination).toLowerCase()) fs.copyFileSync(source, destination);
};
copyIfDifferent(path.join(root, 'public', 'Bac3D_Studio_Offline.html'), path.join(releaseDir, 'Bac3D_Studio.html'));
copyIfDifferent(path.join(root, 'release', 'Bac3D_Studio.ico'), path.join(releaseDir, 'Bac3D_Studio.ico'));
copyIfDifferent(path.join(root, 'CHANGELOG.md'), path.join(releaseDir, 'CHANGELOG.md'));
copyIfDifferent(releaseNotes, path.join(releaseDir, path.basename(releaseNotes)));
copyIfDifferent(path.join(root, 'LICENSE'), path.join(releaseDir, 'LICENSE'));
copyIfDifferent(path.join(root, 'NOTICE.md'), path.join(releaseDir, 'NOTICE.md'));
copyIfDifferent(path.join(root, 'THIRD_PARTY.md'), path.join(releaseDir, 'THIRD_PARTY.md'));

const jsOutDir = path.join(releaseDir, '.packager-esm');
execFileSync(process.execPath, [path.join(root, 'node_modules', 'typescript', 'bin', 'tsc'), '--ignoreConfig', 'src/lib/types.ts', 'src/lib/windowsPackager.ts', '--target', 'ES2022', '--module', 'ESNext', '--moduleResolution', 'Bundler', '--skipLibCheck', '--outDir', jsOutDir], { cwd: root, stdio: 'inherit' });
const compiledPackager = path.join(jsOutDir, 'windowsPackager.js');
let packagerSource = fs.readFileSync(compiledPackager, 'utf8').replace("from './types'", "from './types.js'");
fs.writeFileSync(compiledPackager, packagerSource, 'utf8');
const packager = await import(new URL(`file://${compiledPackager.replaceAll('\\', '/')}`).href);
fs.writeFileSync(path.join(releaseDir, 'Creer_Bac3D_Portable.bat'), packager.generateWindowsPortableBat(), 'utf8');
fs.writeFileSync(path.join(releaseDir, 'LISEZMOI.txt'), packager.generateReadmeTxt(), 'utf8');
fs.rmSync(jsOutDir, { recursive: true, force: true });
console.log(`Release pack prepared at ${releaseDir}`);
