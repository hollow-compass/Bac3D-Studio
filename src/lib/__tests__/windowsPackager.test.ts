import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../types';
import { generateWindowsPortableBat, toAssemblyVersion } from '../windowsPackager';

describe('windowsPackager — version d’assemblage .NET', () => {
  it.each([
    ['1', '1.0.0.0'],
    ['1.5', '1.5.0.0'],
    ['1.5.1', '1.5.1.0'],
    // L’implémentation ne retient que trois composantes puis complète à quatre.
    ['1.5.1.2', '1.5.1.0'],
  ])('normalise %s en %s', (input, expected) => {
    expect(toAssemblyVersion(input)).toBe(expected);
  });

  it('produit toujours quatre composantes numériques', () => {
    for (const input of ['2', '2.4', '2.4.6', '2.4.6.8']) {
      expect(toAssemblyVersion(input)).toMatch(/^\d+\.\d+\.\d+\.\d+$/);
    }
  });
});

describe('windowsPackager — script .bat', () => {
  const bat = generateWindowsPortableBat();

  it('publie le nom d’exécutable de la version courante', () => {
    expect(bat).toContain(`Bac3D_Studio_v${APP_VERSION}.exe`);
    expect(bat).toContain(`title Compilation de Bac3D_Studio_v${APP_VERSION}.exe`);
  });

  it('conserve le paquet WebView2 épinglé (URL et SHA-256)', () => {
    expect(bat).toContain('https://www.nuget.org/api/v2/package/Microsoft.Web.WebView2/1.0.4370.26');
    expect(bat).toContain('$expectedNupkgSha256 = \'1c0dacac84b70109b3fd42f90c53a0ba942abc3a87590d7a4e0ccd86e4a06cf4\'');
  });

  it('utilise des fins de ligne CRLF sur tout le script', () => {
    expect(bat).toContain('\r\n');
    expect(bat.replace(/\r\n/g, '')).not.toContain('\n');
    expect(bat.replace(/\r\n/g, '')).not.toContain('\r');
  });

  it('échappe le dossier d’exécution pour les chemins contenant des espaces', () => {
    expect(bat).toContain('cd /d "%~dp0"');
    expect(bat).toContain('set "BAT_DIR=%~dp0"');
    expect(bat).toContain('set "BAT_FILE=%~f0"');
    expect(bat).toContain("$dir = $env:BAT_DIR.TrimEnd('\\')");
    expect(bat).toContain('Set-Location -LiteralPath $dir');
  });

  it('contient le marqueur de découpe PowerShell et aucune interpolation non résolue', () => {
    expect(bat).toContain('#__PS_START__');
    expect(bat).not.toContain('${exeFilename}');
    expect(bat).not.toContain('${appVersion}');
    expect(bat).not.toContain('${hostCs}');
    expect(bat).not.toContain('${manifestXml}');
  });
});
