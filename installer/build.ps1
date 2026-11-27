# Builds the Windows release files into .\release:
#   Nameplate-Setup-<version>.exe   (Inno Setup installer)
#   Nameplate-<version>.zip         (same files, for manual install)
#   SHA256SUMS.txt                  (checksums to paste into the release notes)
# Usage (from the repo root):  powershell -ExecutionPolicy Bypass -File installer\build.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

# Version comes from the code (LT.VERSION in web/shared.js), so the installer always matches.
$version = (Select-String -Path 'web\shared.js' -Pattern "LT\.VERSION = '([^']+)'").Matches[0].Groups[1].Value
if (-not $version) { throw 'LT.VERSION not found in web/shared.js' }
Write-Host "Nameplate $version"

$iscc = @("${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe", "$env:ProgramFiles\Inno Setup 6\ISCC.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $iscc) { throw 'Inno Setup 6 not found (https://jrsoftware.org/isdl.php)' }

New-Item -ItemType Directory -Force release | Out-Null
& $iscc /Q "/DAppVersion=$version" 'installer\nameplate.iss'
if ($LASTEXITCODE -ne 0) { throw "Inno Setup failed ($LASTEXITCODE)" }

$zip = "release\Nameplate-$version.zip"
$stage = Join-Path $env:TEMP "nameplate-zip-$version"
Remove-Item -Recurse -Force $stage -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force "$stage\Nameplate" | Out-Null
Copy-Item -Recurse web, samples, README.md, LICENSE "$stage\Nameplate"
Remove-Item -Force $zip -ErrorAction SilentlyContinue
Compress-Archive -Path "$stage\Nameplate" -DestinationPath $zip
Remove-Item -Recurse -Force $stage

$files = @("release\Nameplate-Setup-$version.exe", $zip)
$sums = $files | ForEach-Object { '{0}  {1}' -f (Get-FileHash $_ -Algorithm SHA256).Hash.ToLower(), (Split-Path $_ -Leaf) }
$sums | Set-Content -Encoding ascii 'release\SHA256SUMS.txt'
$sums | ForEach-Object { Write-Host $_ }
Write-Host 'Done: release\'
