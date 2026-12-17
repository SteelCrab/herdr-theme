param(
    [switch]$NoSwitch,
    [switch]$Uninstall
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

if ($env:HERDR_APP_HOME) {
    $AppHome = $env:HERDR_APP_HOME
} elseif ($env:XDG_CONFIG_HOME) {
    $AppHome = Join-Path $env:XDG_CONFIG_HOME "herdr-app"
} elseif (Test-Path (Join-Path $HOME ".config\herdr-app")) {
    $AppHome = Join-Path $HOME ".config\herdr-app"
} elseif ($env:APPDATA -and (Test-Path (Join-Path $env:APPDATA "herdr-app"))) {
    $AppHome = Join-Path $env:APPDATA "herdr-app"
} else {
    $AppHome = Join-Path $HOME ".config\herdr-app"
}

$HerdrCmd = Get-Command "herdr-app" -ErrorAction SilentlyContinue
$HerdrBin = if ($HerdrCmd) { $HerdrCmd.Source } elseif (Test-Path "$HOME\.local\bin\herdr-app.exe") { "$HOME\.local\bin\herdr-app.exe" } else { $null }

if ($Uninstall) {
    Write-Host "Removing Ubuntu GNOME theme & layout from: $AppHome"
    if ($HerdrBin) {
        try { & $HerdrBin do layout.switch --name main | Out-Null } catch {}
    }
    Remove-Item -Recurse -Force -ErrorAction SilentlyContinue (Join-Path $AppHome "mods\linux")
    Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $AppHome "layouts\linux.json"), (Join-Path $AppHome "layouts\linux.svg")
    Remove-Item -Force -ErrorAction SilentlyContinue `
        (Join-Path $AppHome "themes\ubuntu-yaru.json"), `
        (Join-Path $AppHome "themes\ubuntu-yaru-dark-slate.json"), `
        (Join-Path $AppHome "themes\ubuntu-yaru-light.json"), `
        (Join-Path $AppHome "themes\gnome-adwaita-light.json")
    Write-Host "Uninstalled."
    exit 0
}

Write-Host "Installing Ubuntu GNOME theme & layout into: $AppHome"
New-Item -ItemType Directory -Force -Path (Join-Path $AppHome "layouts") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $AppHome "themes") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $AppHome "mods\linux\icons") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $AppHome "mods\linux\fonts") | Out-Null

# Copy mod.json first so a running Herdr window sees "place": "none" immediately.
Copy-Item -Force (Join-Path $ScriptDir "mods\linux\mod.json") (Join-Path $AppHome "mods\linux\mod.json")
Copy-Item -Force (Join-Path $ScriptDir "mods\linux\*.js") (Join-Path $AppHome "mods\linux\")
Copy-Item -Force (Join-Path $ScriptDir "mods\linux\icons\*.svg") (Join-Path $AppHome "mods\linux\icons\")
Copy-Item -Force (Join-Path $ScriptDir "mods\linux\fonts\*") (Join-Path $AppHome "mods\linux\fonts\")

Copy-Item -Force (Join-Path $ScriptDir "themes\*.json") (Join-Path $AppHome "themes\")
Copy-Item -Force (Join-Path $ScriptDir "layouts\linux.svg") (Join-Path $AppHome "layouts\linux.svg")
Copy-Item -Force (Join-Path $ScriptDir "layouts\linux.json") (Join-Path $AppHome "layouts\linux.json")

if ($HerdrBin) {
    Write-Host "Checking mod with: $HerdrBin check"
    & $HerdrBin check (Join-Path $AppHome "mods\linux")
    if (-not $NoSwitch) {
        try {
            & $HerdrBin status | Out-Null
            Write-Host "Switching live Herdr window to 'linux' (Ubuntu GNOME) layout..."
            & $HerdrBin do layout.switch --name linux | Out-Null
        } catch {}
    }
}

Write-Host "Done! Press Ctrl+Shift+L in Herdr to switch layouts anytime."
