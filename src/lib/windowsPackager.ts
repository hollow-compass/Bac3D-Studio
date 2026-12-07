import { APP_VERSION } from './types';

/**
 * N'autorise que les versions strictement numériques (« 1.5 », « 1.5.1 »…).
 * La version est interpolée dans du C#, du PowerShell et du batch : un caractère
 * spécial y casserait la compilation, voire permettrait une injection dans le
 * script généré. Toute valeur douteuse est remplacée par « 0.0.0 ».
 */
function sanitizeAppVersion(raw: string): string {
  return /^\d+(\.\d+){1,3}$/.test(raw) ? raw : '0.0.0';
}

/**
 * Convertit la version applicative en version d'assemblage .NET valide
 * (`major.minor.build.revision`) : « 1.5 » → 1.5.0.0, « 1.5.1 » → 1.5.1.0.
 * Sans cette normalisation, un numéro de version à trois composantes produit
 * « 1.5.1.0.0 » que csc.exe refuse (CS0647).
 */
export function toAssemblyVersion(version: string): string {
  const parts = version
    .split('.')
    .map((part) => {
      const value = parseInt(part, 10);
      return Number.isFinite(value) && value >= 0 ? value : 0;
    })
    .slice(0, 3);
  while (parts.length < 4) parts.push(0);
  return parts.join('.');
}

function buildDpiManifestXml(assemblyVer: string): string {
  return String.raw`<?xml version="1.0" encoding="utf-8"?>
<assembly manifestVersion="1.0" xmlns="urn:schemas-microsoft-com:asm.v1" xmlns:asmv3="urn:schemas-microsoft-com:asm.v3">
  <assemblyIdentity version="${assemblyVer}" name="Bac3DStudio.app" />
  <trustInfo xmlns="urn:schemas-microsoft-com:asm.v2">
    <security>
      <requestedPrivileges xmlns="urn:schemas-microsoft-com:asm.v3">
        <requestedExecutionLevel level="asInvoker" uiAccess="false" />
      </requestedPrivileges>
    </security>
  </trustInfo>
  <compatibility xmlns="urn:schemas-microsoft-com:compatibility.v1">
    <application>
      <supportedOS Id="{8e0f7a12-bfb3-4fe8-b9a5-48fd50a15a9a}" />
    </application>
  </compatibility>
  <asmv3:application>
    <asmv3:windowsSettings>
      <dpiAware xmlns="http://schemas.microsoft.com/SMI/2005/WindowsSettings">true/pm</dpiAware>
      <dpiAwareness xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">PerMonitorV2</dpiAwareness>
    </asmv3:windowsSettings>
  </asmv3:application>
</assembly>`;
}

function buildWebView2HostCs(assemblyVer: string, appVersion: string): string {
  return String.raw`using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Bac3D Studio")]
[assembly: AssemblyProduct("Bac3D Studio")]
[assembly: AssemblyVersion("${assemblyVer}")]
[assembly: AssemblyFileVersion("${assemblyVer}")]

public static class Program {
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  private static extern bool SetDllDirectory(string lpPathName);
  [DllImport("user32.dll", SetLastError = true)]
  private static extern bool DestroyIcon(IntPtr hIcon);
  [DllImport("user32.dll", SetLastError = true)]
  private static extern bool SetProcessDpiAwarenessContext(IntPtr value);
  [DllImport("user32.dll", SetLastError = true)]
  private static extern bool SetProcessDPIAware();

  private static string _runtimeDir;
  private static string _configDir;

  private static void EnableHighDpi() {
    try {
      if (!SetProcessDpiAwarenessContext((IntPtr)(-4))) {
        SetProcessDPIAware();
      }
    } catch {
      try { SetProcessDPIAware(); } catch {}
    }
  }

  [STAThread]
  public static void Main() {
    EnableHighDpi();
    try {
      string exeLoc = Assembly.GetExecutingAssembly().Location;
      _runtimeDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Bac3D_Studio", "runtime");
      Directory.CreateDirectory(_runtimeDir);
      InitConfigDirectory(Path.GetDirectoryName(exeLoc));
      ExtractResource("Bac3D_Studio.html", Path.Combine(_runtimeDir, "Bac3D_Studio.html"));
      ExtractResource("Microsoft.Web.WebView2.Core.dll", Path.Combine(_runtimeDir, "Microsoft.Web.WebView2.Core.dll"));
      ExtractResource("Microsoft.Web.WebView2.WinForms.dll", Path.Combine(_runtimeDir, "Microsoft.Web.WebView2.WinForms.dll"));
      ExtractResource(IntPtr.Size == 8 ? "WebView2Loader_x64.dll" : "WebView2Loader_x86.dll", Path.Combine(_runtimeDir, "WebView2Loader.dll"));
      SetDllDirectory(_runtimeDir);
      Environment.SetEnvironmentVariable("PATH", _runtimeDir + ";" + Environment.GetEnvironmentVariable("PATH"));
      AppDomain.CurrentDomain.AssemblyResolve += OnResolveAssembly;
      string htmlPath = Path.Combine(_runtimeDir, "Bac3D_Studio.html");
      LaunchWebView2(_runtimeDir, htmlPath);
    } catch {
      try {
        string fallbackHtml = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Bac3D_Studio", "runtime", "Bac3D_Studio.html");
        FallbackBrowser(fallbackHtml);
      } catch {}
    }
  }

  private static void InitConfigDirectory(string exeDir) {
    try {
      _configDir = Path.Combine(string.IsNullOrEmpty(exeDir) ? AppDomain.CurrentDomain.BaseDirectory : exeDir, "config");
      Directory.CreateDirectory(_configDir);
      string settingsFile = Path.Combine(_configDir, "settings.json");
      if (!File.Exists(settingsFile)) File.WriteAllText(settingsFile, "{}", Encoding.UTF8);
    } catch {
      _configDir = Path.Combine(_runtimeDir, "config");
      try {
        Directory.CreateDirectory(_configDir);
        string settingsFile = Path.Combine(_configDir, "settings.json");
        if (!File.Exists(settingsFile)) File.WriteAllText(settingsFile, "{}", Encoding.UTF8);
      } catch {}
    }
  }

  private static string ReadJsonObjectSafe(string path) {
    try {
      if (!File.Exists(path)) return "{}";
      string txt = File.ReadAllText(path, Encoding.UTF8).Trim();
      if (txt.Length >= 2 && txt.StartsWith("{") && txt.EndsWith("}")) return txt;
      return "{}";
    } catch { return "{}"; }
  }

  private static Assembly OnResolveAssembly(object sender, ResolveEventArgs args) {
    string shortName = new AssemblyName(args.Name).Name + ".dll";
    string candidate = Path.Combine(_runtimeDir, shortName);
    if (File.Exists(candidate)) return Assembly.LoadFrom(candidate);
    return null;
  }

  private static string ComputeSha256(Stream stream) {
    using (SHA256 sha = SHA256.Create()) {
      return BitConverter.ToString(sha.ComputeHash(stream)).Replace("-", String.Empty);
    }
  }

  private static string ComputeFileSha256(string path) {
    using (FileStream fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite)) {
      return ComputeSha256(fs);
    }
  }

  // Vrai uniquement si le fichier present sur le disque a exactement le meme
  // contenu que la ressource embarquee dans l'EXE (comparaison SHA-256, et non
  // longueur + date de modification qui laissaient passer un fichier altere).
  private static bool ResourceMatchesFile(string resName, string destPath) {
    if (!File.Exists(destPath)) return false;
    using (Stream res = Assembly.GetExecutingAssembly().GetManifestResourceStream(resName)) {
      if (res == null) return false;
      if (new FileInfo(destPath).Length != res.Length) return false;
      string expected = ComputeSha256(res);
      string actual = ComputeFileSha256(destPath);
      return String.Equals(expected, actual, StringComparison.OrdinalIgnoreCase);
    }
  }

  private static void ExtractResource(string resName, string destPath) {
    if (ResourceMatchesFile(resName, destPath)) return;
    using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(resName)) {
      if (s == null) return;
      using (FileStream fs = new FileStream(destPath, FileMode.Create, FileAccess.Write, FileShare.Read)) {
        s.CopyTo(fs);
      }
    }
  }

  private static Icon CreateAppIcon() {
    using (Bitmap bmp = new Bitmap(32, 32)) {
      using (Graphics g = Graphics.FromImage(bmp)) {
        g.Clear(Color.FromArgb(11, 15, 23));
        using (SolidBrush br = new SolidBrush(Color.FromArgb(250, 104, 49))) {
          g.FillRectangle(br, 4, 4, 24, 24);
        }
        using (Pen p = new Pen(Color.White, 2f)) {
          g.DrawRectangle(p, 8, 8, 16, 16);
        }
      }
      IntPtr hIcon = bmp.GetHicon();
      try {
        return (Icon)Icon.FromHandle(hIcon).Clone();
      } finally {
        DestroyIcon(hIcon);
      }
    }
  }

  [MethodImpl(MethodImplOptions.NoInlining)]
  private static void LaunchWebView2(string runtimeDir, string htmlPath) {
    Application.EnableVisualStyles();
    Application.SetCompatibleTextRenderingDefault(false);
    finalFormRun(runtimeDir, htmlPath);
  }

  [MethodImpl(MethodImplOptions.NoInlining)]
  private static void finalFormRun(string runtimeDir, string htmlPath) {
    Form form = new Form();
    form.AutoScaleMode = AutoScaleMode.Dpi;
    form.Text = "Bac3D Studio v${appVersion} — Générateur paramétrique STL / 3MF";
    form.Width = 1440;
    form.Height = 900;
    form.MinimumSize = new Size(960, 640);
    form.StartPosition = FormStartPosition.CenterScreen;
    form.WindowState = FormWindowState.Maximized;
    form.BackColor = Color.FromArgb(11, 15, 23);
    try { Icon assoc = Icon.ExtractAssociatedIcon(Application.ExecutablePath); form.Icon = assoc != null ? assoc : CreateAppIcon(); } catch {}
    WebView2 webView = new WebView2();
    webView.Dock = DockStyle.Fill;
    webView.BackColor = Color.FromArgb(11, 15, 23);
    CoreWebView2CreationProperties props = new CoreWebView2CreationProperties();
    props.UserDataFolder = Path.Combine(runtimeDir, "wv2_data");
    webView.CreationProperties = props;
    webView.CoreWebView2InitializationCompleted += delegate(object sender, CoreWebView2InitializationCompletedEventArgs e) {
      if (e.IsSuccess && webView.CoreWebView2 != null) {
        webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = true;
        webView.CoreWebView2.Settings.IsStatusBarEnabled = false;
        webView.CoreWebView2.Settings.IsWebMessageEnabled = true;
        string trustedHtmlPath = Path.GetFullPath(htmlPath);
        webView.CoreWebView2.NavigationStarting += delegate(object navSender, CoreWebView2NavigationStartingEventArgs navEv) {
          try {
            Uri target = new Uri(navEv.Uri);
            navEv.Cancel = !target.IsFile || !String.Equals(Path.GetFullPath(target.LocalPath), trustedHtmlPath, StringComparison.OrdinalIgnoreCase);
          } catch { navEv.Cancel = true; }
        };
        webView.CoreWebView2.NewWindowRequested += delegate(object winSender, CoreWebView2NewWindowRequestedEventArgs winEv) {
          winEv.Handled = true;
        };
        webView.CoreWebView2.WebMessageReceived += delegate(object msSender, CoreWebView2WebMessageReceivedEventArgs ev) {
          try {
            Uri source = new Uri(ev.Source);
            if (!source.IsFile || !String.Equals(Path.GetFullPath(source.LocalPath), trustedHtmlPath, StringComparison.OrdinalIgnoreCase)) return;
            string msg = ev.TryGetWebMessageAsString();
            if (string.IsNullOrEmpty(msg)) return;
            if (msg == "LOAD_CONFIG") {
              string sJson = ReadJsonObjectSafe(Path.Combine(_configDir, "settings.json"));
              string payload = "{\"type\":\"configLoaded\",\"settings\":" + sJson + "}";
              webView.CoreWebView2.PostWebMessageAsJson(payload);
            } else if (msg.StartsWith("SAVE_SETTINGS:")) {
              Directory.CreateDirectory(_configDir);
              File.WriteAllText(Path.Combine(_configDir, "settings.json"), msg.Substring(14), Encoding.UTF8);
            }
          } catch {}
        };
      } else {
        FallbackBrowser(htmlPath);
        form.Close();
      }
    };
    form.Controls.Add(webView);
    webView.Source = new Uri(htmlPath);
    Application.Run(form);
  }

  private static void FallbackBrowser(string htmlPath) {
    string uri = new Uri(htmlPath).AbsoluteUri;
    string[] browsers = new string[] {
      Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Microsoft\Edge\Application\msedge.exe"),
      Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Microsoft\Edge\Application\msedge.exe"),
      Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Google\Chrome\Application\chrome.exe"),
      Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Google\Chrome\Application\chrome.exe")
    };
    foreach (string b in browsers) {
      if (File.Exists(b)) { Process.Start(b, "--app=\"" + uri + "\" --start-maximized"); return; }
    }
    Process.Start(new ProcessStartInfo(uri) { UseShellExecute = true });
  }
}`;
}

function buildFallbackHostCs(assemblyVer: string): string {
  return String.raw`using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;

[assembly: AssemblyTitle("Bac3D Studio")]
[assembly: AssemblyProduct("Bac3D Studio")]
[assembly: AssemblyVersion("${assemblyVer}")]
[assembly: AssemblyFileVersion("${assemblyVer}")]

public static class Program {
  [STAThread]
  public static void Main() {
    string runtimeDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Bac3D_Studio", "runtime");
    Directory.CreateDirectory(runtimeDir);
    string htmlPath = Path.Combine(runtimeDir, "Bac3D_Studio.html");
    using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("Bac3D_Studio.html")) {
      if (s != null) { using (FileStream fs = new FileStream(htmlPath, FileMode.Create, FileAccess.Write)) { s.CopyTo(fs); } }
    }
    string uri = new Uri(htmlPath).AbsoluteUri;
    string[] browsers = new string[] {
      Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Microsoft\Edge\Application\msedge.exe"),
      Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Microsoft\Edge\Application\msedge.exe"),
      Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Google\Chrome\Application\chrome.exe"),
      Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Google\Chrome\Application\chrome.exe")
    };
    foreach (string b in browsers) {
      if (File.Exists(b)) { Process.Start(b, "--app=\"" + uri + "\" --start-maximized"); return; }
    }
    Process.Start(new ProcessStartInfo(uri) { UseShellExecute = true });
  }
}`;
}

/**
 * Génère le script batch Windows (.bat) qui compile automatiquement
 * Bac3D_Studio_v${APP_VERSION}.exe en tant que fenêtre native Windows autonome WebView2
 * avec les ressources 100 % hors-ligne embarquées et rendu net Per-Monitor DPI v2.
 * Utilise un chargeur polyglotte .bat/.ps1 pour éviter la limite de 8191 caractères de cmd.exe.
 */
export function generateWindowsPortableBat(): string {
  const appVersion = sanitizeAppVersion(APP_VERSION);
  const exeFilename = `Bac3D_Studio_v${appVersion}.exe`;
  const assemblyVer = toAssemblyVersion(appVersion);
  const manifestXml = buildDpiManifestXml(assemblyVer);
  const hostCs = buildWebView2HostCs(assemblyVer, appVersion);
  const fallbackCs = buildFallbackHostCs(assemblyVer);

  const psScript = String.raw`#__PS_START__
$ErrorActionPreference = 'Stop'
$buildTmp = $null
try {
  $dir = $env:BAT_DIR.TrimEnd('\')
  Set-Location -LiteralPath $dir
  Write-Host '=== Compilation de ${exeFilename} (WebView2 Portable High-DPI) ===' -ForegroundColor Cyan
  $htmlFile = $null
  foreach ($candidate in @('Bac3D_Studio.html', 'index.html')) {
    if (Test-Path -LiteralPath $candidate) { $htmlFile = (Get-Item -LiteralPath $candidate).FullName; break }
  }
  if (-not $htmlFile) {
    $files = @(Get-ChildItem -Filter '*.html' -File)
    if ($files.Count -ge 1) {
      $m = $files | Where-Object { $_.Name -match 'bac3d|index' } | Select-Object -First 1
      $htmlFile = if ($m) { $m.FullName } else { $files[0].FullName }
    }
  }
  if (-not $htmlFile) {
    Write-Host '[ERREUR] Aucun fichier Bac3D_Studio.html trouve dans ce dossier !' -ForegroundColor Red
    Write-Host ('Dossier actuel : ' + $dir) -ForegroundColor Gray
    exit 1
  }
  Write-Host ('Source offline : ' + [System.IO.Path]::GetFileName($htmlFile)) -ForegroundColor Gray
  $csc = Join-Path ([System.Runtime.InteropServices.RuntimeEnvironment]::GetRuntimeDirectory()) 'csc.exe'
  if (-not (Test-Path -LiteralPath $csc)) {
    throw 'Compilateur .NET Framework (csc.exe) introuvable sur ce poste Windows.'
  }
  $buildTmp = Join-Path $env:TEMP ('Bac3D_Build_' + [Guid]::NewGuid().ToString('N').Substring(0,8))
  New-Item -ItemType Directory -Path $buildTmp -Force | Out-Null
  $outExe = Join-Path $dir '${exeFilename}'
  $stagedExe = Join-Path $dir '${exeFilename}.building'
  if (Test-Path -LiteralPath $stagedExe) { Remove-Item -LiteralPath $stagedExe -Force }
  $manifestPath = Join-Path $buildTmp 'app.manifest'
  $manifestXml = @'
${manifestXml}
'@
  [System.IO.File]::WriteAllText($manifestPath, $manifestXml, [System.Text.Encoding]::UTF8)
  $icoPath = Join-Path $buildTmp 'Bac3D_Studio.ico'
  $localIco = Join-Path $dir 'Bac3D_Studio.ico'
  if (Test-Path -LiteralPath $localIco) {
    Copy-Item -LiteralPath $localIco -Destination $icoPath -Force
  } else {
    Add-Type -AssemblyName System.Drawing
    function New-RRect([float]$x,[float]$y,[float]$w,[float]$h,[float]$r){$p=[System.Drawing.Drawing2D.GraphicsPath]::new();$d=$r*2.0;$p.AddArc($x,$y,$d,$d,180,90);$p.AddArc($x+$w-$d,$y,$d,$d,270,90);$p.AddArc($x+$w-$d,$y+$h-$d,$d,$d,0,90);$p.AddArc($x,$y+$h-$d,$d,$d,90,90);$p.CloseFigure();return $p}
    $sizes = @(16, 32, 48, 64, 128, 256)
    $pngs = @()
    foreach ($sz in $sizes) {
      $bmp = [System.Drawing.Bitmap]::new($sz, $sz, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $g = [System.Drawing.Graphics]::FromImage($bmp)
      $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
      $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
      $g.Clear([System.Drawing.Color]::Transparent)
      [float]$s=$sz; [float]$pad=$s*0.04; [float]$box=$s-$pad*2.0; [float]$rad=$s*0.22
      $tp = New-RRect $pad $pad $box $box $rad
      $gr = [System.Drawing.RectangleF]::new($pad,$pad,$box,$box)
      $g.FillPath([System.Drawing.Drawing2D.LinearGradientBrush]::new($gr,[System.Drawing.Color]::FromArgb(255,24,34,52),[System.Drawing.Color]::FromArgb(255,11,15,23),[float]135.0),$tp)
      [float]$fw=[Math]::Max(1.5,$s*0.038); [float]$fp=$pad+$fw*0.5
      $fpen = [System.Drawing.Pen]::new([System.Drawing.Drawing2D.LinearGradientBrush]::new($gr,[System.Drawing.Color]::FromArgb(255,255,129,82),[System.Drawing.Color]::FromArgb(255,234,88,12),[float]45.0),$fw)
      $g.DrawPath($fpen,(New-RRect $fp $fp ($s-$fp*2.0) ($s-$fp*2.0) ($rad-$fw*0.35)))
      [float]$cx=$s*0.50; [float]$cy=$s*0.51; [float]$rx=$s*0.31; [float]$ry=$s*0.155; [float]$ht=$s*0.115; [float]$hb=$s*0.175
      $tT=[System.Drawing.PointF]::new($cx,$cy-$ht-$ry); $tR=[System.Drawing.PointF]::new($cx+$rx,$cy-$ht); $tB=[System.Drawing.PointF]::new($cx,$cy-$ht+$ry); $tL=[System.Drawing.PointF]::new($cx-$rx,$cy-$ht)
      [float]$rxB=$rx*0.82; [float]$ryB=$ry*0.82
      $bR=[System.Drawing.PointF]::new($cx+$rxB,$cy+$hb); $bB=[System.Drawing.PointF]::new($cx,$cy+$hb+$ryB); $bL=[System.Drawing.PointF]::new($cx-$rxB,$cy+$hb)
      $iC=[System.Drawing.PointF]::new($cx,$cy-$ht+$ry*0.38)
      $g.FillPolygon([System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255,45,62,86)),[System.Drawing.PointF[]]@($tT,$iC,$tB,$tL))
      $g.FillPolygon([System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255,31,44,65)),[System.Drawing.PointF[]]@($tT,$tR,$tB,$iC))
      $cp=[System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(165,56,189,248),[float][Math]::Max(1.0,$s*0.014))
      $g.DrawLine($cp,$tT,$iC); $g.DrawLine($cp,$iC,$tL); $g.DrawLine($cp,$iC,$tR)
      $g.FillPolygon([System.Drawing.Drawing2D.LinearGradientBrush]::new($tL,$bB,[System.Drawing.Color]::FromArgb(255,255,134,82),[System.Drawing.Color]::FromArgb(255,250,104,49)),[System.Drawing.PointF[]]@($tL,$tB,$bB,$bL))
      $g.FillPolygon([System.Drawing.Drawing2D.LinearGradientBrush]::new($tR,$bB,[System.Drawing.Color]::FromArgb(255,234,88,12),[System.Drawing.Color]::FromArgb(255,175,58,12)),[System.Drawing.PointF[]]@($tB,$tR,$bR,$bB))
      $rp=[System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(245,248,250,252),[float][Math]::Max(1.1,$s*0.024))
      $rp.LineJoin=[System.Drawing.Drawing2D.LineJoin]::Round; $rp.StartCap=[System.Drawing.Drawing2D.LineCap]::Round; $rp.EndCap=[System.Drawing.Drawing2D.LineCap]::Round
      $g.DrawPolygon($rp,[System.Drawing.PointF[]]@($tT,$tR,$tB,$tL)); $g.DrawLine($rp,$tL,$bL); $g.DrawLine($rp,$tB,$bB); $g.DrawLine($rp,$tR,$bR); $g.DrawLine($rp,$bL,$bB); $g.DrawLine($rp,$bB,$bR)
      $g.Dispose()
      $ms = [System.IO.MemoryStream]::new(); $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
      $pngs += ,@($sz, $ms.ToArray()); $ms.Dispose(); $bmp.Dispose()
    }
    $fs = [System.IO.FileStream]::new($icoPath, [System.IO.FileMode]::Create, [System.IO.FileAccess]::Write)
    $bw = [System.IO.BinaryWriter]::new($fs)
    $bw.Write([UInt16]0); $bw.Write([UInt16]1); $bw.Write([UInt16]$sizes.Count)
    [int]$off = 6 + 16 * $sizes.Count
    foreach ($e in $pngs) { [int]$sz=$e[0]; [byte[]]$b=$e[1]; $d=if($sz -ge 256){[byte]0}else{[byte]$sz}; $bw.Write($d); $bw.Write($d); $bw.Write([byte]0); $bw.Write([byte]0); $bw.Write([UInt16]1); $bw.Write([UInt16]32); $bw.Write([UInt32]$b.Length); $bw.Write([UInt32]$off); $off+=$b.Length }
    foreach ($e in $pngs) { $bw.Write([byte[]]$e[1]) }
    $bw.Dispose(); $fs.Dispose()
  }
  $wv2Ready = $false
  $coreDll = $null; $wfDll = $null; $loader64 = $null; $loader86 = $null
  # Empreinte SHA-256 du paquet officiel Microsoft.Web.WebView2 1.0.4370.26
  # (https://www.nuget.org/api/v2/package/Microsoft.Web.WebView2/1.0.4370.26,
  #  9 829 410 octets, releve le 2026-11-25). Les DLL extraites de ce paquet sont
  #  compilees DANS l'EXE livre : toute divergence est traitee comme une
  #  compromission, le paquet est rejete et aucune DLL non verifiee n'atteint csc.exe.
  $expectedNupkgSha256 = '1c0dacac84b70109b3fd42f90c53a0ba942abc3a87590d7a4e0ccd86e4a06cf4'
  try {
    Write-Host 'Telechargement du pont WebView2 (Microsoft.Web.WebView2)...' -ForegroundColor Cyan
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $nupkg = Join-Path $buildTmp 'wv2.zip'
    $wv2Dir = Join-Path $buildTmp 'wv2'
    $wc = New-Object System.Net.WebClient
    $wc.Headers.Add('User-Agent', 'Bac3D-Portable-Builder/${appVersion}')
    $wc.DownloadFile('https://www.nuget.org/api/v2/package/Microsoft.Web.WebView2/1.0.4370.26', $nupkg)
    $actualNupkgSha256 = (Get-FileHash -LiteralPath $nupkg -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actualNupkgSha256 -ne $expectedNupkgSha256) {
      Write-Host '[ERREUR] Empreinte SHA-256 du paquet WebView2 invalide : paquet rejete.' -ForegroundColor Red
      Write-Host ('         attendu : ' + $expectedNupkgSha256) -ForegroundColor Gray
      Write-Host ('         obtenu  : ' + $actualNupkgSha256) -ForegroundColor Gray
      throw 'Verification d integrite du paquet WebView2 echouee.'
    }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::ExtractToDirectory($nupkg, $wv2Dir)
    $coreDll  = Get-ChildItem -Path $wv2Dir -Filter 'Microsoft.Web.WebView2.Core.dll' -Recurse | Where-Object { $_.FullName -match 'net4' } | Select-Object -First 1
    $wfDll    = Get-ChildItem -Path $wv2Dir -Filter 'Microsoft.Web.WebView2.WinForms.dll' -Recurse | Where-Object { $_.FullName -match 'net4' } | Select-Object -First 1
    $loader64 = Get-ChildItem -Path $wv2Dir -Filter 'WebView2Loader.dll' -Recurse | Where-Object { $_.FullName -match 'win-x64' } | Select-Object -First 1
    $loader86 = Get-ChildItem -Path $wv2Dir -Filter 'WebView2Loader.dll' -Recurse | Where-Object { $_.FullName -match 'win-x86' } | Select-Object -First 1
    if ($coreDll -and $wfDll -and $loader64 -and $loader86) { $wv2Ready = $true }
  } catch {
    Write-Host ('[INFO] NuGet indisponible (' + $_.Exception.Message + ') -> bascule mode fenetre Edge/Chrome.') -ForegroundColor Yellow
  }
  $hostCs = Join-Path $buildTmp 'Bac3DHost.cs'
  if ($wv2Ready) {
    Write-Host 'Compilation de ${exeFilename} avec WebView2 natif embarque...' -ForegroundColor Cyan
    $csCode = @'
${hostCs}
'@
    [System.IO.File]::WriteAllText($hostCs, $csCode, [System.Text.Encoding]::UTF8)
    $cscArgs = @(
      '/nologo', '/target:winexe', '/platform:anycpu', '/optimize+',
      ('/win32icon:' + $icoPath),
      ('/win32manifest:' + $manifestPath),
      ('/out:' + $stagedExe),
      '/reference:System.dll', '/reference:System.Core.dll', '/reference:System.Drawing.dll', '/reference:System.Windows.Forms.dll',
      ('/reference:' + $coreDll.FullName), ('/reference:' + $wfDll.FullName),
      ('/resource:' + $htmlFile + ',Bac3D_Studio.html'),
      ('/resource:' + $coreDll.FullName + ',Microsoft.Web.WebView2.Core.dll'),
      ('/resource:' + $wfDll.FullName + ',Microsoft.Web.WebView2.WinForms.dll'),
      ('/resource:' + $loader64.FullName + ',WebView2Loader_x64.dll'),
      ('/resource:' + $loader86.FullName + ',WebView2Loader_x86.dll'),
      $hostCs
    )
    & $csc @cscArgs
    if ($LASTEXITCODE -ne 0) { throw ('Echec de compilation csc.exe (code ' + $LASTEXITCODE + ')') }
  } else {
    Write-Host 'Compilation de ${exeFilename} (mode fenetre autonome)...' -ForegroundColor Cyan
    $csFallback = @'
${fallbackCs}
'@
    [System.IO.File]::WriteAllText($hostCs, $csFallback, [System.Text.Encoding]::UTF8)
    $cscArgs = @(
      '/nologo', '/target:winexe', '/platform:anycpu', '/optimize+',
      ('/win32icon:' + $icoPath),
      ('/win32manifest:' + $manifestPath),
      ('/out:' + $stagedExe),
      ('/resource:' + $htmlFile + ',Bac3D_Studio.html'),
      $hostCs
    )
    & $csc @cscArgs
    if ($LASTEXITCODE -ne 0) { throw ('Echec de compilation csc.exe (code ' + $LASTEXITCODE + ')') }
  }
  if (-not (Test-Path -LiteralPath $stagedExe) -or (Get-Item -LiteralPath $stagedExe).Length -le 0) {
    throw 'Nouvel executable absent ou vide.'
  }
  if (Test-Path -LiteralPath $outExe) {
    $backupExe = $outExe + '.previous'
    if (Test-Path -LiteralPath $backupExe) { Remove-Item -LiteralPath $backupExe -Force }
    [System.IO.File]::Move($outExe, $backupExe)
    try {
      [System.IO.File]::Move($stagedExe, $outExe)
      Remove-Item -LiteralPath $backupExe -Force
    } catch {
      if ((Test-Path -LiteralPath $backupExe) -and -not (Test-Path -LiteralPath $outExe)) {
        [System.IO.File]::Move($backupExe, $outExe)
      }
      throw
    }
  } else {
    [System.IO.File]::Move($stagedExe, $outExe)
  }
  if (Test-Path -LiteralPath $outExe) {
    $mo = [Math]::Round((Get-Item -LiteralPath $outExe).Length / 1MB, 2)
    Write-Host ''
    Write-Host ('[SUCCES] ${exeFilename} (' + $mo + ' Mo) cree avec succes !') -ForegroundColor Green
    Write-Host '100% autonome et hors-ligne : copiez uniquement ${exeFilename} sur une cle USB.' -ForegroundColor Gray
  }
} catch {
  Write-Host ''
  Write-Host '[ERREUR DE COMPILATION]' -ForegroundColor Red
  Write-Host $_.Exception.Message -ForegroundColor Yellow
} finally {
  if ($stagedExe -and (Test-Path -LiteralPath $stagedExe)) { Remove-Item -LiteralPath $stagedExe -Force -ErrorAction SilentlyContinue }
  if ($buildTmp -and (Test-Path -LiteralPath $buildTmp)) { Remove-Item -LiteralPath $buildTmp -Recurse -Force -ErrorAction SilentlyContinue }
  # Le script temporaire porte un nom unique par execution (voir l'en-tete .bat) :
  # on ne supprime que ce fichier, et seulement s'il existe encore.
  $selfPs = $env:BAC3D_COMPILE_PS
  if ($selfPs -and ([System.IO.Path]::GetFileName($selfPs) -like 'Bac3D_Compile_*.ps1') -and (Test-Path -LiteralPath $selfPs)) { Remove-Item -LiteralPath $selfPs -Force -ErrorAction SilentlyContinue }
}`;

  const batHeader = [
    '@echo off',
    'chcp 65001 >nul',
    `title Compilation de ${exeFilename} (Portable WebView2)`,
    'cd /d "%~dp0"',
    'set "BAT_DIR=%~dp0"',
    'set "BAT_FILE=%~f0"',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "$c = [IO.File]::ReadAllText($env:BAT_FILE, [Text.Encoding]::UTF8); $m = \'#__\' + \'PS_START__\'; $p = Join-Path $env:TEMP (\'Bac3D_Compile_\' + [Guid]::NewGuid().ToString(\'N\') + \'.ps1\'); $env:BAC3D_COMPILE_PS = $p; [IO.File]::WriteAllText($p, $c.Substring($c.LastIndexOf($m)), [Text.Encoding]::UTF8); try { & $p } finally { if (Test-Path -LiteralPath $p) { Remove-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue } }"',
    'echo.',
    'pause',
    'exit /b',
  ].join('\r\n');

  return `${batHeader}\r\n${psScript.replace(/\r?\n/g, '\r\n')}`;
}

export function generateReadmeTxt(): string {
  const appVersion = sanitizeAppVersion(APP_VERSION);
  const exeFilename = `Bac3D_Studio_v${appVersion}.exe`;
  return [
    '====================================================================',
    `  BAC3D STUDIO v${appVersion} — PACK PORTABLE WINDOWS (HORS-LIGNE / WEBVIEW2)`,
    '====================================================================',
    '',
    'ETAPE 1 :',
    '  Decompressez tous les fichiers de cette archive dans un meme dossier.',
    '  - Bac3D_Studio.html (application 3D 100% autonome, sans internet)',
    '  - Creer_Bac3D_Portable.bat (compilateur automatique .EXE)',
    '',
    'ETAPE 2 :',
    '  Double-cliquez sur "Creer_Bac3D_Portable.bat".',
    `  Windows compile automatiquement "${exeFilename}" avec WebView2`,
    "  et l'application hors-ligne entierement embarquee a l'interieur.",
    '  ATTENTION : cette compilation telecharge le pont WebView2 depuis',
    "  NuGet, elle demande donc une connexion internet a ce moment precis.",
    '',
    'UTILISATION PORTABLE :',
    `  Une fois cree, "${exeFilename}" est 100% autonome.`,
    '  Vous pouvez le copier seul sur une cle USB et le lancer sur',
    "  n'importe quel PC Windows 10/11 meme sans connexion internet.",
    '====================================================================',
  ].join('\r\n');
}
