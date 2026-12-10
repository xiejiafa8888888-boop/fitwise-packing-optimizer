$ErrorActionPreference = "Stop"

$projectRoot = Split-Path $PSScriptRoot -Parent
$package = Get-Content -Raw (Join-Path $projectRoot "package.json") | ConvertFrom-Json
$version = $package.version
$builder = Join-Path $projectRoot "node_modules\.bin\electron-builder.cmd"
$electronExe = Join-Path $projectRoot "node_modules\electron\dist\electron.exe"

if (-not (Test-Path -LiteralPath $electronExe)) {
  throw "Electron runtime is missing. Run pnpm install first."
}

Push-Location $projectRoot
try {
  & $builder --win --x64 --dir
  if ($LASTEXITCODE -ne 0) {
    throw "electron-builder unpacked build failed."
  }

  $makensis = Get-ChildItem (Join-Path $env:LOCALAPPDATA "electron-builder\Cache") `
    -Recurse -Filter "makensis.exe" `
    -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1

  if (-not $makensis) {
    throw "NSIS makensis.exe was not found. Run electron-builder once to download NSIS."
  }

  & $makensis.FullName /INPUTCHARSET UTF8 (Join-Path $projectRoot "build\installer.nsi")
  if ($LASTEXITCODE -ne 0) {
    throw "NSIS installer build failed."
  }

  $deliveryDir = Join-Path $projectRoot "output\installers"
  New-Item -ItemType Directory -Path $deliveryDir -Force | Out-Null
  Copy-Item -LiteralPath (Join-Path $projectRoot "release\Fitwise-Setup-$version-x64.exe") `
    -Destination $deliveryDir -Force

  $portableZip = Join-Path $deliveryDir "Fitwise-Portable-$version-x64.zip"
  if (Test-Path -LiteralPath $portableZip) {
    Remove-Item -LiteralPath $portableZip -Force
  }
  Compress-Archive -Path (Join-Path $projectRoot "release\win-unpacked\*") `
    -DestinationPath $portableZip `
    -CompressionLevel Optimal

  $artifacts = Get-ChildItem $deliveryDir -File |
    Where-Object { $_.Extension -in @(".exe", ".zip") }
  $hashes = $artifacts | Get-FileHash -Algorithm SHA256
  $hashLines = $hashes | ForEach-Object {
    "{0}  {1}" -f $_.Hash, [IO.Path]::GetFileName($_.Path)
  }
  [IO.File]::WriteAllLines(
    (Join-Path $deliveryDir "SHA256SUMS.txt"),
    $hashLines,
    [Text.UTF8Encoding]::new($false)
  )

  Write-Host "Installer and portable ZIP generated in: $deliveryDir"
} finally {
  Pop-Location
}
