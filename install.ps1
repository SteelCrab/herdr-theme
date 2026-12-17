# Installs Herdr themes from this repository on Windows.
#
#   .\install.ps1                  install every Herdr App theme (ubuntu, macos)
#   .\install.ps1 macos            install one theme and switch the window to it
#   .\install.ps1 ubuntu -NoSwitch
#   .\install.ps1 macos -Uninstall
param(
    [Parameter(Position = 0)]
    [ValidateSet("all", "ubuntu", "macos")]
    [string]$Theme = "all",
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

$Targets = if ($Theme -eq "all") { @("ubuntu", "macos") } else { @($Theme) }
$Generated = @("mod.json", "gpui-kit.d.ts", "herdr.d.ts", "jsconfig.json")

function Get-LayoutName([string]$Src) {
    (Get-ChildItem (Join-Path $Src "layouts\*.json") | Select-Object -First 1).BaseName
}

function Install-AppTheme([string]$Name) {
    $Src = Join-Path $ScriptDir "app\$Name"
    Write-Host "Installing the $Name theme into: $AppHome"
    foreach ($dir in "layouts", "themes", "mods") {
        New-Item -ItemType Directory -Force -Path (Join-Path $AppHome $dir) | Out-Null
    }
    foreach ($mod in Get-ChildItem -Directory (Join-Path $Src "mods")) {
        $Dest = Join-Path $AppHome "mods\$($mod.Name)"
        New-Item -ItemType Directory -Force -Path $Dest | Out-Null
        # mod.json first, so a running window sees "place": "none" before main.js.
        Copy-Item -Force (Join-Path $mod.FullName "mod.json") (Join-Path $Dest "mod.json")
        foreach ($file in Get-ChildItem -Recurse -File $mod.FullName | Where-Object { $Generated -notcontains $_.Name }) {
            $rel = $file.FullName.Substring($mod.FullName.Length + 1)
            $target = Join-Path $Dest $rel
            New-Item -ItemType Directory -Force -Path (Split-Path -Parent $target) | Out-Null
            Copy-Item -Force $file.FullName $target
        }
        if ($HerdrBin) { & $HerdrBin check $Dest }
    }
    Copy-Item -Force (Join-Path $Src "themes\*.json") (Join-Path $AppHome "themes\")
    Copy-Item -Force (Join-Path $Src "layouts\*") (Join-Path $AppHome "layouts\")
}

function Uninstall-AppTheme([string]$Name) {
    $Src = Join-Path $ScriptDir "app\$Name"
    Write-Host "Removing the $Name theme from: $AppHome"
    if ($HerdrBin) {
        try {
            $status = & $HerdrBin status | Out-String
            if ($status -match "`"layout`": `"$(Get-LayoutName $Src)`"") {
                & $HerdrBin do layout.switch --name main | Out-Null
            }
        } catch {}
    }
    foreach ($mod in Get-ChildItem -Directory (Join-Path $Src "mods")) {
        Remove-Item -Recurse -Force -ErrorAction SilentlyContinue (Join-Path $AppHome "mods\$($mod.Name)")
    }
    foreach ($file in (Get-ChildItem (Join-Path $Src "layouts")) + (Get-ChildItem (Join-Path $Src "themes\*.json"))) {
        $kind = Split-Path -Leaf (Split-Path -Parent $file.FullName)
        Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $AppHome "$kind\$($file.Name)")
    }
}

foreach ($t in $Targets) {
    if ($Uninstall) { Uninstall-AppTheme $t } else { Install-AppTheme $t }
}

if (-not $Uninstall -and $HerdrBin -and -not $NoSwitch -and $Theme -ne "all") {
    try {
        & $HerdrBin status | Out-Null
        $layout = Get-LayoutName (Join-Path $ScriptDir "app\$Theme")
        Write-Host "Switching the Herdr window to '$layout'..."
        & $HerdrBin do layout.switch --name $layout | Out-Null
    } catch {}
}

Write-Host "Done. Ctrl+Shift+L or Settings > Look switches layouts. The herdr TUI theme (tui/) is macOS and Linux only."
