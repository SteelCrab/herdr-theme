# Ubuntu GNOME

An Ubuntu GNOME (Yaru Dark, Canonical Aubergine, and Ubuntu Orange `#e95420`) desktop layout, theme pair, and multi-role mod for Herdr across Linux, macOS, and Windows. It bundles `Ubuntu Sans` and `Ubuntu Sans Mono` directly inside `mods/linux/fonts/` so no system font installation is required.

![Ubuntu GNOME](preview.png)

## What you see

- **Top bar (`34px`, `#120f14`, draggable):**
  - **Left:** GNOME 46+ dynamic workspace pill (`#231c27`) with an elongated `#e95420` pill for the active space and dots for other spaces, followed by the Ubuntu emblem (`ubuntu.svg`), active space name, optional `@machine` badge, and git branch pill.
  - **Center:** Dead-centered Korean date and clock pill (`12월 17일 (목)  15:53`) paired with a live coding-agent summary badge.
  - **Right:** Live CPU and memory pill, Nautilus Files and Git Changes drawer toggles, GNOME Quick Settings pill (Tux, sliders, gear), and circular Yaru window controls (`window.minimize`, `window.maximize`, and `#e95420` `window.close`) where `window().buttons` is true; on macOS, `76px` left padding leaves room for traffic lights at `[12, 10]`.
- **Left Ubuntu Dock (`60px` panel or `66px` floating island, `#171219`):**
  - **Top:** Spaces as `42×42` rounded-11 Yaru squircles with a `3×20` `#e95420` active bar on the left edge (or 1–3 running tab dots when inactive), plus a `+` new-space button.
  - **Middle:** Live coding agents sorted by pinned and urgency, rendered with their program icons and status badges.
  - **Bottom:** Pinned Terminal/Agent launcher (`>_`), Nautilus Files toggle, SSH hub tile, and 9-dot GNOME Show Applications button (`42×42`).
  - **Expanded sidebar (`264px`+):** spaces, coding agents, and a **머신 · SSH** section listing this computer, paired Herdr machines (`hc machine ls --json`) and SSH bookmarks / `~/.ssh/config` hosts, with `+ 머신` and `SSH 허브` buttons and a footer bar showing the active space's machine.
- **Desktop & GTK4 workspace (`#4a123b` → `#22081e` at `135°`):**
  - **GTK4 Adwaita tab strip (`42px`):** Rounded-10 bar (`#28232a`) holding pill tabs (`28px` high, `#e95420` border on the active tab), a minimized-tabs restore chip when any tabs are settled, `+` new tab, `▾` start-agent menu, and split-right / split-down buttons.
  - **GTK4 Yaru terminal windows:** Every pane is framed (`lone: true`, `gap: 8`, `radius: 10`, `#221320` terminal surface, `2px` `#e95420` focus border) with a `34px` Yaru headerbar (`#38313b` focused, `#28232a` unfocused) displaying focus dot, program icon, `user@host: ~/cwd` or program title, git branch chip, zoom restore chip, agent status, and circular Yaru controls.
  - **Right drawer (`panel`, `360px`, hidden by default):** Rounded-10 Yaru surface hosting `files` and `changes` with `bare: true`, the Kanban board, and the **SSH & 머신 연결** hub.
- **SSH & 머신 연결 hub (role `ssh`, drawer or overlay):** title row with close; `+ 머신 페어링` (`mod.open machine-add`), `관리` (`app.settings` Machines), `새로고침`; a quick-connect field (`user@host [-p 2222] [-i ~/key]`) with `새 탭 SSH`, `우측 분할 SSH`, `+ 북마크 저장`; connected Herdr machines (this computer first, each with `이동` and `+ 스페이스`); SSH hosts from bookmarks and `~/.ssh/config` (including `Include`), filtered by the field.

## How it behaves

- **Agent statuses:**
  - `working`: native `.spin(900)` orange ring (`#e95420`) in the top clock pill, dock squircle corner, tab pill, and pane headerbar.
  - `blocked`: coral-red (`#f66151`) pill (`대기` / `입력 대기`) in the top clock and pane headerbar, plus red corner dots on dock tiles and workspace dots.
  - `done`: emerald-green (`#2ec27e`) dot in the top clock, workspace indicator, dock tile, tab pill, and headerbar.
  - `idle`: quiet dim indicators; agents remain listed in the dock and calendar center.
- **Clicks, hovers, and wheel:**
  - Scrolling over the top-left workspace pill runs `space.prev` / `space.next`; clicking it opens **Activities Overview**.
  - Clicking the center clock opens **Calendar & Agent Notification Center**; clicking any agent row focuses it (`agent.focus`).
  - Clicking the CPU/RAM pill opens **About This Linux System (Neofetch)**.
  - Clicking the top-right Quick Settings pill opens **GNOME Quick Settings** (Yaru Dark / Yaru Light switch via `app.theme`, Nautilus/Git toggles, `- / 100% / +` zoom, palette, search, layout switch).
  - Clicking the dock's bottom 9-dot button opens **Show Applications** (GNOME Terminal, all installed coding agents from `knownAgents()`, System Monitor, Files, Git Changes, Neofetch, Settings).
  - Double-clicking a tab renames it (`tab.rename`); middle-clicking or `×` closes it (`tab.close`); scrolling the tab bar switches tabs (`tab.prev` / `tab.next`).
  - Clicking `−` on a pane headerbar settles the tab (`tab.settle`), surfacing a restore chip on the tab bar (`tab.unsettle`); double-clicking a headerbar or clicking `□` zooms the pane (`pane.zoom`).
  - SSH hub: Enter in the field opens `ssh <spec>` in a new tab; a host row connects in a tab or a right split, pairs it as a Herdr machine (`hc machine add <target> --json`), or saves / removes a bookmark (`shared("linux.ssh.bookmarks.v1")`). A paired machine's `이동` selects its space (or creates one); `+ 스페이스` always creates one on that machine.
  - `Ctrl+Shift+B` toggles the `sidebar` dock; `Ctrl+Shift+L` cycles layouts; Settings > Look exposes `wallpaper`, `dock_style`, and `window_gaps`.

## Built from

- **Layout (`layouts/linux.json`, preview `layouts/linux.svg`):**
  - `root` (`column`) → `topbar` (`block`, `34px`, `linux` role `"topbar"`) + `desktop-body` (`row`)
  - `desktop-body` → `sidebar` (`block`, `60px`, `linux` role `"dock"`) + `work` (`column`)
  - `work` → `tabs` (`block`, `42px`, `linux` role `"tabbar"`) + `workspace-body` (`row`)
  - `workspace-body` → `main` (`block`, `{ tab: "active" }` with `linux` role `"headerbar"`) + `panel` (`column`, hidden stack `panel-body` with shipped `files` and `changes` mods using `{ bare: true }`).
- **Themes:** 2 Dark themes (`themes/ubuntu-yaru.json`, `themes/ubuntu-yaru-dark-slate.json`) and 2 Light themes (`themes/ubuntu-yaru-light.json`, `themes/gnome-adwaita-light.json`), switched live via `app.theme` + `settings.json` `appearance` sync, with adaptive `shellPalette(theme())` across all bars and panels.
- **Shipped overlays reused:** `picker` (space/tab fuzzy switcher), `new-menu` (new terminal/agent/worktree popup), `menu` (right-click context menus for `space`, `tab`, and `pane`).
- **Mod (`mods/linux/`):** `main.js` dispatches `props().role` across `topbar.js`, `dock.js` (dual `60px` icon dock and `264px`/`328px`+ draggable expanded sidebar), `tabbar.js`, `headerbar.js`, `ssh.js` (SSH & machine hub; parsing, `~/.ssh/config` reading and `hc machine` calls in `ssh-utils.js`), `kanban.js` (4-column Kanban board persisted in `shared("linux.kanban.v1")` with coding-agent task launcher, usable in `panel-body` drawer, split pane, or full tab), and `overlays.js` (`quick`, `calendar`, `activities`, `apps`, `about`), using shared helpers in `helpers.js`, vector icons in `icons/*.svg`, and bundled fonts in `fonts/` (`UbuntuSans.ttf`, `UbuntuSansMono.ttf`, `UbuntuSansMono-Italic.ttf`).
- **Host & system access (no network access):**
  - Guarded by `if (checking()) return;` and paused when `window()?.visible === false`.
  - Reads local CPU/RAM/OS telemetry every 5s: `readTextFile` on `/proc/stat`, `/proc/meminfo`, `/proc/loadavg` on Linux (fallback `sh` + `uname` / `/etc/os-release`), `sh` + `sysctl` / `vm_stat` / `sw_vers` on macOS, and `powershell` `Get-CimInstance` on native Windows.
  - Reads `~/.ssh/config` (and its `Include` files) and runs `hc machine ls --json` / `hc machine add` for the SSH hub; it never connects anywhere until you pick a host.
  - Launching "System Monitor" in Show Apps opens a tab running `btop`, `htop`, or `top` (or `Get-Process` on native Windows).

## Watch out

- Copy `mods/linux/mod.json` (`"place": "none"`) before `main.js` into a live `~/.config/herdr-app` folder so Herdr does not auto-dock a standalone copy into the current layout on first sight.
- All colors in `themes/*.json` must remain 6-digit `#rrggbb` hex; translucent `#rrggbbaa` colors belong only inside mod code or layout node fields that accept alpha.
- Keep `gpui-kit.d.ts` and `jsconfig.json` out of version control; Herdr regenerates them inside `mods/linux/`.
- Never animate spinners with timers: use `svg("mods/linux/icons/spinner.svg").spin(900)`.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/linux` exits 0 with `check passed`.
- `herdr-app do layout.switch --name linux` switches cleanly and `herdr-app status` reports `"layout": "linux"` and `"errors": []`.
- `Ubuntu Sans` and `Ubuntu Sans Mono` render on machines without Ubuntu fonts installed via `mods/linux/fonts/`.
- Clicking Activities, Clock, CPU/RAM, Quick Settings, and the 9-dot App Grid each opens its GNOME overlay and closes cleanly on Esc without entries in `errors`.
- `herdr-app do layout.select --stack panel-body --child ssh` then `layout.show --id panel` shows the SSH hub with its full title, this computer under connected machines, and every `Host` from `~/.ssh/config`.
