# Builds the Windows release files into .\release:
#   Nameplate-Setup-<version>.exe   (Inno Setup installer: the native OBS plugin + guide + samples)
#   Nameplate-<version>.zip         (the plugin folder for a manual install into %ProgramData%\obs-studio\plugins)
#   SHA256SUMS.txt                  (checksums to paste into the release notes)
# Needs the built plugin in release\plugin\obs-nameplate (CI: .github/workflows/release.yml builds it first;
# locally: download the "obs-nameplate-plugin-windows" artifact of the Native plugin workflow into release\plugin).
# Usage (from the repo root):  powershell -ExecutionPolicy Bypass -File installer\build.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

# Version comes from the code (LT.VERSION in web/shared.js), so the installer always matches.
$version = (Select-String -Path 'web\shared.js' -Pattern "LT\.VERSION = '([^']+)'").Matches[0].Groups[1].Value
if (-not $version) { throw 'LT.VERSION not found in web/shared.js' }
Write-Host "Nameplate $version"

$plugin = 'release\plugin\obs-nameplate'
if (-not (Test-Path "$plugin\obs-nameplate.dll")) { throw "Built plugin not found in $plugin (see the comment at the top; OBS 33+ layout: obs-nameplate.dll next to data\)" }
# The web files always come from this checkout, so the installer matches web/ even with an older plugin build.
Remove-Item -Recurse -Force "$plugin\data\web" -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force "$plugin\data\web" | Out-Null
Copy-Item 'web\*' "$plugin\data\web" -Recurse
Remove-Item -Force "$plugin\*.pdb" -ErrorAction SilentlyContinue   # debug symbols stay in the CI artifact

$iscc = @("${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe", "$env:ProgramFiles\Inno Setup 6\ISCC.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $iscc) { throw 'Inno Setup 6 not found (https://jrsoftware.org/isdl.php)' }

& $iscc /Q "/DAppVersion=$version" 'installer\nameplate.iss'
if ($LASTEXITCODE -ne 0) { throw "Inno Setup failed ($LASTEXITCODE)" }

$zip = "release\Nameplate-$version.zip"
Remove-Item -Force $zip -ErrorAction SilentlyContinue
Compress-Archive -Path $plugin -DestinationPath $zip

$files = @("release\Nameplate-Setup-$version.exe", $zip)
$sums = $files | ForEach-Object { '{0}  {1}' -f (Get-FileHash $_ -Algorithm SHA256).Hash.ToLower(), (Split-Path $_ -Leaf) }
$sums | Set-Content -Encoding ascii 'release\SHA256SUMS.txt'
$sums | ForEach-Object { Write-Host $_ }
Write-Host 'Done: release\'
