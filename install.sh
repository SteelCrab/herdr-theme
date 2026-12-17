#!/usr/bin/env bash
set -euo pipefail

# Installs Herdr themes from this repository. Works on Linux and macOS.
#
#   ./install.sh                 install every Herdr App theme (ubuntu, macos)
#   ./install.sh macos           install one theme and switch the window to it
#   ./install.sh ubuntu --no-switch
#   ./install.sh macos --uninstall
#   ./install.sh tui             install the Lavender Dusk theme for the herdr TUI

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_HOME="${HERDR_APP_HOME:-${XDG_CONFIG_HOME:-$HOME/.config}/herdr-app}"
TUI_HOME="${XDG_CONFIG_HOME:-$HOME/.config}/herdr"
APP_THEMES=(ubuntu macos)

SWITCH=auto
UNINSTALL=0
TARGETS=()

usage() {
  sed -n '4,10p' "$0" | sed 's/^# \{0,1\}//'
}

for arg in "$@"; do
  case "$arg" in
    --no-switch) SWITCH=0 ;;
    --uninstall) UNINSTALL=1 ;;
    -h|--help) usage; exit 0 ;;
    all) TARGETS+=("${APP_THEMES[@]}") ;;
    ubuntu|macos|tui) TARGETS+=("$arg") ;;
    *) echo "Unknown argument: $arg" >&2; usage >&2; exit 2 ;;
  esac
done
[ ${#TARGETS[@]} -eq 0 ] && TARGETS=("${APP_THEMES[@]}")

HERDR_BIN=""
if command -v herdr-app >/dev/null 2>&1; then
  HERDR_BIN="$(command -v herdr-app)"
elif [ -x "$HOME/.local/bin/herdr-app" ]; then
  HERDR_BIN="$HOME/.local/bin/herdr-app"
elif [ -x "/Applications/Herdr.app/Contents/MacOS/herdr-app" ]; then
  HERDR_BIN="/Applications/Herdr.app/Contents/MacOS/herdr-app"
fi

# The layout a theme folder ships (layouts/<name>.json).
layout_of() {
  local f
  for f in "$1"/layouts/*.json; do basename "$f" .json; return; done
}

install_app_theme() {
  local name="$1" src="$SCRIPT_DIR/app/$1" mod f
  echo "Installing the $name theme into: $APP_HOME"
  mkdir -p "$APP_HOME/layouts" "$APP_HOME/themes" "$APP_HOME/mods"
  for mod in "$src"/mods/*/; do
    mod="$(basename "$mod")"
    mkdir -p "$APP_HOME/mods/$mod"
    # mod.json first, so a running window sees "place": "none" before main.js.
    cp "$src/mods/$mod/mod.json" "$APP_HOME/mods/$mod/mod.json"
    while IFS= read -r f; do
      mkdir -p "$APP_HOME/mods/$mod/$(dirname "$f")"
      cp "$src/mods/$mod/$f" "$APP_HOME/mods/$mod/$f"
    done < <(cd "$src/mods/$mod" && find . -type f ! -name mod.json ! -name gpui-kit.d.ts ! -name herdr.d.ts ! -name jsconfig.json)
    if [ -n "$HERDR_BIN" ]; then
      "$HERDR_BIN" check "$APP_HOME/mods/$mod"
    fi
  done
  cp "$src"/themes/*.json "$APP_HOME/themes/"
  cp "$src"/layouts/* "$APP_HOME/layouts/"
}

uninstall_app_theme() {
  local name="$1" src="$SCRIPT_DIR/app/$1" f
  echo "Removing the $name theme from: $APP_HOME"
  if [ -n "$HERDR_BIN" ] && "$HERDR_BIN" status 2>/dev/null | grep -q "\"layout\": \"$(layout_of "$src")\""; then
    "$HERDR_BIN" do layout.switch --name main >/dev/null 2>&1 || true
  fi
  for f in "$src"/mods/*/; do rm -rf "$APP_HOME/mods/$(basename "$f")"; done
  for f in "$src"/layouts/* "$src"/themes/*.json; do rm -f "$APP_HOME/${f#"$src"/}"; done
}

install_tui() {
  local src="$SCRIPT_DIR/tui" backup
  echo "Installing Lavender Dusk for the herdr TUI into: $TUI_HOME"
  mkdir -p "$TUI_HOME/scripts"
  if [ -f "$TUI_HOME/config.toml" ] && ! cmp -s "$src/config.toml" "$TUI_HOME/config.toml"; then
    backup="$TUI_HOME/config.toml.bak-$(date +%Y%m%d%H%M%S)"
    cp "$TUI_HOME/config.toml" "$backup"
    echo "Kept your previous config as $backup"
  fi
  cp "$src/config.toml" "$TUI_HOME/config.toml"
  cp "$src/scripts/agents-status.sh" "$TUI_HOME/scripts/"
  chmod +x "$TUI_HOME/scripts/agents-status.sh"
  if command -v herdr >/dev/null 2>&1; then
    herdr plugin link "$src/plugin" || true
    if herdr config check; then herdr server reload-config || true; fi
  else
    echo "herdr is not on PATH: run 'herdr plugin link $src/plugin' once it is."
  fi
}

uninstall_tui() {
  echo "Unlinking the Lavender Dusk plugin. config.toml stays; restore a config.toml.bak-* by hand for the old one."
  if command -v herdr >/dev/null 2>&1; then herdr plugin unlink lavender-dusk || true; fi
}

for target in "${TARGETS[@]}"; do
  if [ "$target" = tui ]; then
    if [ "$UNINSTALL" -eq 1 ]; then uninstall_tui; else install_tui; fi
  elif [ "$UNINSTALL" -eq 1 ]; then
    uninstall_app_theme "$target"
  else
    install_app_theme "$target"
  fi
done

if [ "$UNINSTALL" -eq 0 ] && [ -n "$HERDR_BIN" ]; then
  app_targets=()
  for target in "${TARGETS[@]}"; do
    if [ "$target" != tui ]; then app_targets+=("$target"); fi
  done
  # Switch only when one app theme was named (not when installing everything).
  if [ ${#app_targets[@]} -eq 1 ] && [ $# -gt 0 ] && [ "$SWITCH" != 0 ] && "$HERDR_BIN" status >/dev/null 2>&1; then
    layout="$(layout_of "$SCRIPT_DIR/app/${app_targets[0]}")"
    echo "Switching the Herdr window to '$layout'..."
    "$HERDR_BIN" do layout.switch --name "$layout" >/dev/null
  fi
fi

echo "Done. Ctrl+Shift+L (Cmd+Shift+L on macOS) or Settings > Look switches layouts."
