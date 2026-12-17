#!/usr/bin/env bash
set -euo pipefail

# Ubuntu GNOME (Yaru Dark / Aubergine / Orange) installer for Herdr App
# Works on Linux and macOS.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_HOME="${HERDR_APP_HOME:-${XDG_CONFIG_HOME:-$HOME/.config}/herdr-app}"

SWITCH_NOW=1
UNINSTALL=0

for arg in "$@"; do
  case "$arg" in
    --no-switch) SWITCH_NOW=0 ;;
    --uninstall) UNINSTALL=1 ;;
    -h|--help)
      echo "Usage: ./install.sh [--no-switch] [--uninstall]"
      exit 0
      ;;
  esac
done

HERDR_BIN=""
if command -v herdr-app >/dev/null 2>&1; then
  HERDR_BIN="$(command -v herdr-app)"
elif [ -x "$HOME/.local/bin/herdr-app" ]; then
  HERDR_BIN="$HOME/.local/bin/herdr-app"
elif [ -x "/Applications/Herdr.app/Contents/MacOS/herdr-app" ]; then
  HERDR_BIN="/Applications/Herdr.app/Contents/MacOS/herdr-app"
fi

if [ "$UNINSTALL" -eq 1 ]; then
  echo "Removing Ubuntu GNOME theme & layout from: $APP_HOME"
  if [ -n "$HERDR_BIN" ]; then
    "$HERDR_BIN" do layout.switch --name main >/dev/null 2>&1 || true
  fi
  rm -rf "$APP_HOME/mods/linux"
  rm -f "$APP_HOME/layouts/linux.json" "$APP_HOME/layouts/linux.svg"
  rm -f "$APP_HOME/themes/ubuntu-yaru.json" "$APP_HOME/themes/ubuntu-yaru-light.json"
  echo "Uninstalled."
  exit 0
fi

echo "Installing Ubuntu GNOME theme & layout into: $APP_HOME"
mkdir -p "$APP_HOME/layouts" "$APP_HOME/themes" "$APP_HOME/mods/linux/icons" "$APP_HOME/mods/linux/fonts"

# Copy mod.json first so a running Herdr window sees "place": "none" immediately.
cp "$SCRIPT_DIR/mods/linux/mod.json" "$APP_HOME/mods/linux/mod.json"
cp "$SCRIPT_DIR/mods/linux/"*.js "$APP_HOME/mods/linux/"
cp "$SCRIPT_DIR/mods/linux/icons/"*.svg "$APP_HOME/mods/linux/icons/"
cp "$SCRIPT_DIR/mods/linux/fonts/"* "$APP_HOME/mods/linux/fonts/"

cp "$SCRIPT_DIR/themes/ubuntu-yaru.json" "$APP_HOME/themes/ubuntu-yaru.json"
cp "$SCRIPT_DIR/themes/ubuntu-yaru-light.json" "$APP_HOME/themes/ubuntu-yaru-light.json"
cp "$SCRIPT_DIR/layouts/linux.svg" "$APP_HOME/layouts/linux.svg"
cp "$SCRIPT_DIR/layouts/linux.json" "$APP_HOME/layouts/linux.json"

if [ -n "$HERDR_BIN" ]; then
  echo "Checking mod with: $HERDR_BIN check"
  "$HERDR_BIN" check "$APP_HOME/mods/linux"
  if [ "$SWITCH_NOW" -eq 1 ] && "$HERDR_BIN" status >/dev/null 2>&1; then
    echo "Switching live Herdr window to 'linux' (Ubuntu GNOME) layout..."
    "$HERDR_BIN" do layout.switch --name linux >/dev/null
  fi
fi

echo "Done! Press Ctrl+Shift+L (or Cmd+Shift+L / Settings > Look) in Herdr to switch layouts anytime."
