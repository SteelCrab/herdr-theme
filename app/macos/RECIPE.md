# macOS

A macOS desktop for Herdr: a translucent menu bar with Apple-style menus and status items, a Safari-style tab strip, every pane framed as a macOS window with traffic lights and a centered title, and a magnifying Dock over a gradient wallpaper. Spotlight, Control Center, Notification Center, Launchpad, Mission Control and About This Computer open as overlays. Light and dark follow the system through a theme pair.

![macOS](preview.png)

## What you see

- **Menu bar (`28px`, `window_drag`)**: frosted bar (`#1c1c1ed1` dark, `#f6f6f8c7` light) over the wallpaper.
  - **Left:** 12px traffic lights (`#ff5f57`, `#febc2e`, `#28c840`, glyphs on hover) where `window().buttons` is true; an apple glyph (Apple menu); bold `Herdr`; `셸`, `편집`, `보기`, `윈도우`, `도움말`. On macOS with `titlebar: "none"` the bar pads 78px for the system lights at `[12, 8]`.
  - **Right:** agent status (red dot and count when blocked, spinner and count when working, green dot when done, else a bell), CPU% and used memory, Spotlight, Control Center, and the clock `12월 17일 (목) 오후 4:32`.
- **Tab strip (`34px`)**: rounded-10 glass bar (`#262628d9` dark). Left: Finder toggle, the space chip (18px colored tile with its initial, name, `@machine`, git branch). Middle: equal-width tabs (90–260px, 26px tall); the active one is the terminal background with a border and small shadow. A tab shows its close button on its left on hover, its program icon and title centered, and its status on the right. Right: settled-tab chip, `+`, `⌄` agent menu, split right/down, Git changes toggle.
- **Windows**: the active tab's panes with `gap 10`, `radius 11`, `border`, `focus: input`, `veil 0.16`, `lone: true`, and a 30px header per pane: traffic lights (grey `#4b4b4f` when unfocused), centered `program icon · title — folder`, and on the right the branch (or split buttons on hover) and status: spinner, red `입력 필요` pill, or green dot.
- **Right drawer (`panel`, 340px, hidden)**: shipped `files` and `changes` with `bare: true`.
- **Dock (`76px` block, bottom)**: a 58px glass panel (`#2a2a2cb8`, radius 18, `shadow_lg`) centered on the wallpaper. Icons are 44px tiles that grow to 60/52/47px for the hovered icon and its neighbours with native `transition("width"|"height")`. Order: Finder (files), Launchpad, Terminal (new-menu; right-click opens a tab), Mission Control │ spaces (colored tile and initial, running dot, bright dot on the active one) and `+` │ agents (program tile and icon) │ System Settings. Badges: red count for blocked, spinner chip for working, green dot for done.
- **Wallpaper**: `#1b3a78 → #8b4c9f` at 160° (options: Sonoma `#2f6f5e → #d4955a`, Big Sur `#243f75 → #c9587a`, Graphite `#2a2a2d`).

## How it behaves

- **Statuses**: working → native `svg(spinner).spin(900)` in the accent blue; blocked → red (`#ff453a` / `#ff3b30`) dot, pill or Dock badge with a count; done → green; idle → nothing.
- Menu-bar items open on mouse-down as popups under the item (`at` = the item's bounds). Menu rows highlight in the accent color, show a check for on states and the bound key in macOS glyphs (`⌃⇧T`) from `keys()`.
- Clock or agent status → Notification Center; CPU → About; magnifier → Spotlight; toggles icon → Control Center.
- Spotlight: an `InputState` field; results mix agents, tabs, spaces, Herdr actions and installed agents from `knownAgents()`; ↑/↓ move, Enter or click runs, Esc closes.
- Control Center: Finder, Git and Dock toggles; Dark Mode writes `settings.json` `appearance`; Focus zooms the focused pane; display `−`, `%` (reset), `+`; agents summary; layout, palette, Spotlight, settings buttons.
- Mission Control: space thumbnails (click selects), `+` new space, and the active space's tabs as window cards with the lead terminal's last lines from `hc read <t> --lines 40`.
- Double-click a tab to rename, middle-click to close, wheel over the strip to switch tabs. Double-click a pane header to zoom. Right-click a space, tab or pane for the shipped `menu`.
- `macos.spotlight`, `macos.launchpad`, `macos.mission`, `macos.control`, `macos.notifications`, `macos.about`, `macos.apple` are mod commands the menu bar copy handles via `nextCommand()`; they are in the palette.

## Built from

- **Layout `layouts/macos.json`**: `root` column (`titlebar: "none"`, `traffic_lights: [12, 8]`, `theme: {light: "macos-light", dark: "macos-dark"}`, `font: "Geist Mono"` 13.5, `ui_font: "Geist"`) → `menubar` block (role `menubar`) + `desktop` row + `dock` block (role `dock`, `edge: "bottom"`). `desktop` → hidden `dock-left` (role `dock`, `edge: "left"`) + `work` column (padding `[6, 10]`) → `tabs` block (role `tabbar`) + `workspace-body` row → `main` (`{tab: "active"}`, header role `titlebar`) + `panel` (stack `panel-body`: `files`, `changes`).
- **Options**: `wallpaper` (sets `root.background`), `dock_position` (hides `dock` and shows `dock-left`, or hides both), `window_gaps` (sets `work`, `workspace-body` and the pane gap).
- **Themes**: `themes/macos-dark.json` (`#1e1e1e`, accent `#0a84ff`) and `themes/macos-light.json` (`#ffffff`, accent `#007aff`).
- **Mod `mods/macos/`**: `main.js` dispatches `props().role` to `menubar.js`, `dock.js`, `tabbar.js`, `titlebar.js` and the overlay classes in `overlays.js` (`menu`, `spotlight`, `control`, `notifications`, `launchpad`, `mission`, `about`). `menus.js` holds every menu's items and the overlay openers; `helpers.js` the glass palette, traffic-light colors, key glyphs and panel toggles; `sysinfo.js` reads host facts. Icons are 16px stroke SVGs in `icons/`.
- **Host access**: no network. Every 5s while `window()?.visible` it reads CPU and memory: `/proc` (with a `sh` fallback) on Linux, `ps`/`sysctl`/`vm_stat` on macOS, CIM on Windows. Once: `uname`, `/etc/os-release` or `sw_vers`, CPU model, cores, uptime. Mission Control runs `hc read`. "활성 상태 보기" opens a tab running `btop`, `htop` or `top`.

## Watch out

- `.bg()` takes solid colors only; `Background.linear_gradient` is for canvas paths. App tiles are therefore solid.
- `app.theme` only changes the half of a `{light, dark}` pair that matches the name's lightness, so Dark Mode must change `appearance` instead (compare-and-swap with `writeTextFile`).
- The Dock grows icons upward past its 58px panel; keep the block 76px so the largest icon (60px) fits.
- `herdr-app check` renders only the default role (About). Check the other roles by copying the mod and changing the default role.
- Keep menu item counts and `menuHeight()` in step: both come from `menuItems()`.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/macos` passes, and so does each role.
- `herdr-app do layout.switch --name macos` gives `"layout": "macos"` and `"errors": []` in `herdr-app status`.
- `herdr-app do macos.spotlight` (and `launchpad`, `mission`, `control`, `notifications`, `about`) each open their overlay, and Esc closes it.
- With `appearance` light the bars, Dock and terminals turn light.
