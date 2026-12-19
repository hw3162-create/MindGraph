param([string]$Dest, [string]$Version)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.Drawing
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("mg-build-" + [guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($tmp)
try {
  $sdk = $env:MINDGRAPH_WEBVIEW_SDK
  if (!$sdk) {
    $sdk = Join-Path $tmp 'sdk.zip'
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -UseBasicParsing -Uri 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg' -OutFile $sdk
  }
  if ([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([IO.File]::ReadAllBytes($sdk))).Replace('-','') -ne 'EF128016DD1E51C59178C827ED5B8AA3322C57AFA8675D930F8109505542AD74') { throw "WebView2 SDK checksum mismatch" }
  [IO.Compression.ZipFile]::ExtractToDirectory($sdk,$tmp)
  $core = 'Microsoft.Web.WebView2.Core.dll'
  $forms = 'Microsoft.Web.WebView2.WinForms.dll'
  foreach ($name in @($core,$forms)) { Copy-Item -LiteralPath "$tmp\lib\net462\$name" -Destination $Dest }
  Copy-Item -LiteralPath "$tmp\runtimes\win-x64\native\WebView2Loader.dll" -Destination $Dest
  foreach ($name in @('LICENSE','NOTICE')) { Copy-Item -LiteralPath "$tmp\$name.txt" -Destination "$Dest\WebView2-$name.txt" }

  $bitmap = New-Object Drawing.Bitmap 192,192
  $g = [Drawing.Graphics]::FromImage($bitmap)
  $g.SmoothingMode = 'AntiAlias'
  $g.ScaleTransform(4,4)
  $g.FillEllipse([Drawing.Brushes]::FloralWhite,0,0,48,48)
  $g.FillEllipse((New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#B97862'))),26,5,10,10)
  $pen = New-Object Drawing.Pen ([Drawing.ColorTranslator]::FromHtml('#647967')),2.4
  $pen.StartCap = $pen.EndCap = 'Round'
  $g.DrawBezier($pen,5,29,9,20,12,12,16,12)
  $g.DrawBezier($pen,16,12,21,12,24,29,29,29)
  $g.DrawBezier($pen,29,29,33,29,37,23,42,17)
  $g.DrawBezier($pen,8,34,12,28,14,19,17,19)
  $g.DrawBezier($pen,17,19,21,19,23,35,30,35)
  $g.DrawBezier($pen,30,35,34,35,39,29,42,25)
  $g.Dispose()
  $icon = [Drawing.Icon]::FromHandle($bitmap.GetHicon())
  $stream = [IO.File]::Create("$tmp\icon.ico")
  $icon.Save($stream)
  $stream.Close()
  $csc = "$env:SystemRoot\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
  $flags = @('/nologo','/target:winexe','/platform:x64','/codepage:65001',"/win32icon:$tmp\icon.ico",'/r:System.Windows.Forms.dll','/r:System.Drawing.dll')
  & $csc @flags "/r:$Dest\$core" "/r:$Dest\$forms" "/out:$Dest\MindGraph.exe" 'desktop\Launcher.cs'
  if ($LASTEXITCODE) { throw 'Launcher compilation failed' }
  [IO.Compression.ZipFile]::CreateFromDirectory($Dest,"$tmp\app.zip")
  $setup = Join-Path (Split-Path $Dest -Parent) "MindGraph-$Version-Setup.exe"
  $digits = $Version -replace '-rc\.','.'
  Set-Content -LiteralPath "$tmp\version.cs" -Value "[assembly:System.Reflection.AssemblyVersion(""$digits"")]" -Encoding Ascii
  & $csc @flags '/r:System.IO.Compression.dll' '/r:System.IO.Compression.FileSystem.dll' '/r:Microsoft.CSharp.dll' "/resource:$tmp\app.zip,app.zip" "/out:$setup" 'desktop\Setup.cs' "$tmp\version.cs"
  if ($LASTEXITCODE) { throw 'Installer compilation failed' }
} finally {
  $resolved = [IO.Path]::GetFullPath($tmp)
  if ([IO.Path]::GetDirectoryName($resolved) -eq [IO.Path]::GetTempPath().TrimEnd('\') -and [IO.Path]::GetFileName($resolved) -match '^mg-build-[a-f0-9]{32}$') {
    Remove-Item -LiteralPath $resolved -Recurse -Force
  }
}
