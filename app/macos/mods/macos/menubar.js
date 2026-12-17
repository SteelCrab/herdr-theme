import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import {
  agents,
  checking,
  nextCommand,
  run,
  setBadge,
  setWindowTitle,
  spaces,
  window as appWindow,
} from "herdr";
import { CLEAR, ICON, LIGHTS, activeSidePanel, clearBars, glass, host, menuClock, own, statusWord, unzoomed } from "./helpers.js";
import { ISLAND, GROUPS, activeAgents, openIslandList, programTile, since, stateMark } from "./island.js";
import { MENU_BAR, OPEN, openMenu } from "./menus.js";

// The bar's width (the window's, in window pixels), for opening the agent
// list in the middle from a command.
let barWidth = 0;

// A narrow window gives the panes its room: when it narrows past
// PANEL_ROOM, an open side panel (Finder or Git) hides; when it widens back,
// the panel the narrowing hid comes back, unless one was opened meanwhile.
// A panel opened while the window is narrow is left alone.
const PANEL_ROOM = 960;
let wide = true;
let foldedPanel = null;
function fitPanel(width) {
  if (checking()) return;
  const nowWide = unzoomed(width) >= PANEL_ROOM;
  if (nowWide === wide) return;
  wide = nowWide;
  if (!nowWide) {
    const side = activeSidePanel();
    if (side) {
      foldedPanel = side;
      run("layout.hide", { id: "panel" });
    }
    return;
  }
  if (foldedPanel && !activeSidePanel()) {
    run("layout.select", { stack: "panel-body", child: foldedPanel });
    run("layout.show", { id: "panel" });
  }
  foldedPanel = null;
}

// `macos.<name>` commands (palette, keys.json, `herdr-app do`) reach the menu bar.
const COMMANDS = {
  island: () => openIslandList(barWidth ? { x: barWidth / 2, y: 4, width: 0, height: 26 } : null),
  spotlight: () => OPEN.spotlight(),
  launchpad: () => OPEN.launchpad(),
  mission: () => OPEN.mission(),
  remote: () => OPEN.remote(),
  control: () => OPEN.control(),
  notifications: () => OPEN.notifications(),
  about: () => OPEN.about(),
  apple: () => openMenu("apple"),
  space_icon: () => OPEN.spaceIcon(spaces().find((s) => s.active)?.id),
};
import { Sampler, loadHostFacts } from "./sysinfo.js";

// The bar narrows in steps, by its own width (logical pixels):
//   3  everything;
//   2  the clock without the date, CPU% without memory, the island without
//      the space and time;
//   1  the clock's time only, no CPU, the island as its tile and mark;
//   0  also 편집 … 도움말 fold into a ⋯ menu.
const STEPS = [640, 900, 1240];
const stepFor = (width) => STEPS.filter((w) => width >= w).length;

// "12월 17일 (목) 오후 6:04" → "(목) 오후 6:04" → "오후 6:04".
function clockText(full, step) {
  if (step >= 3) return full;
  if (step === 2) return full.replace(/^\d+월 \d+일 /, "");
  return full.replace(/^.*\)\s*/, "");
}

function trafficLight(id, color, ring, glyph, cmd, hovered) {
  return own(div())
    .id(id)
    .w(12)
    .h(12)
    .flex_none()
    .rounded_full()
    .bg(color)
    .border_1()
    .border_color(ring)
    .flex()
    .items_center()
    .justify_center()
    .cursor_pointer()
    .on_click(() => run(cmd))
    .when(hovered, (el) => el.child(svg(ICON(glyph)).size(8).text_color(LIGHTS.glyph)));
}

export default class MenuBar {
  init(_props, cx) {
    this.clock = menuClock();
    this.lightsHover = false;
    this.width = Infinity;
    this.lastTitle = null;
    this.lastBadge = null;
    this.sampler = new Sampler();
    if (checking()) return;

    cx.spawn(async (cx) => {
      await loadHostFacts();
      await this.sampler.sample();
      cx.notify();
    });
    cx.spawn(async () => {
      for (;;) {
        const c = await nextCommand();
        COMMANDS[c]?.();
      }
    });
    cx.timer.every(5000, (cx) => {
      if (appWindow()?.visible === false) return;
      cx.spawn(async (cx) => {
        await this.sampler.sample();
        this.clock = menuClock();
        cx.notify();
      });
    });
  }

  item(hover, id, child, onDown, tip) {
    return h_flex()
      .id(id)
      .h(24)
      .px(9)
      .flex_none()
      .items_center()
      .rounded_full()
      .cursor_pointer()
      .when(Boolean(tip), (el) => el.tooltip(tip))
      .hover((s) => s.bg(hover))
      .on_mouse_down("left", (e, cx) => {
        cx.stop_propagation();
        onDown(e);
      })
      .on_mouse_down("right", (_e, cx) => cx.stop_propagation())
      .child(child);
  }

  // The agent island in the middle (black in both appearances, like a
  // Dynamic Island): the most urgent agent, its space and how long it has
  // been in that state; with more agents, a pill per state. A click opens
  // the list of them all (island.js). Hidden while no agent is waiting,
  // working or done.
  island(step) {
    const list = activeAgents();
    const lead = list[0];
    if (!lead) return null;
    const many = list.length > 1;
    const when = since(lead.since);
    const pill = (g, n) =>
      h_flex()
        .flex_none()
        .h(20)
        .px(8)
        .gap(5)
        .items_center()
        .rounded_full()
        .bg(g.status === "working" ? "#ffffff1a" : `${g.color}38`)
        .text_color(g.status === "blocked" ? "#ff6961" : g.status === "done" ? g.color : ISLAND.text)
        .text_size(11.5)
        .font_semibold()
        .child(stateMark(g.status, 11))
        .child(div().child(`${g.label} ${n}`));
    const counts = GROUPS.map((g) => [g, list.filter((a) => a.status === g.status).length]).filter(([, n]) => n);

    return h_flex()
      .id("mb-island")
      .flex_none()
      .max_w(560)
      .h(26)
      .pl(4)
      .pr(many ? 3 : step >= 2 ? 10 : 7)
      .gap(step >= 2 ? 8 : 6)
      .items_center()
      .rounded_full()
      .bg(ISLAND.bg)
      .border_1()
      .border_color(ISLAND.ring)
      .shadow_lg()
      .text_color(ISLAND.text)
      .text_size(12.5)
      .cursor_pointer()
      .hover((s) => s.border_color("#ffffff47"))
      .tooltip(
        many
          ? `에이전트 ${list.length} — ${counts.map(([g, n]) => `${g.label} ${n}`).join(", ")} (누르면 목록)`
          : `${lead.program?.name || "에이전트"} — ${lead.space_name} · ${statusWord(lead.status)} (누르면 목록)`,
      )
      .on_mouse_down("left", (e, cx) => {
        cx.stop_propagation();
        openIslandList(e.bounds);
      })
      .on_mouse_down("right", (_e, cx) => cx.stop_propagation())
      .child(programTile(lead, 18))
      .when(step >= 2, (el) =>
        el.child(div().flex_none().font_semibold().child(lead.program?.name || lead.title || "에이전트")),
      )
      .when(step >= 3, (el) =>
        el.child(
          div().min_w(0).truncate().text_color(ISLAND.dim).child(when ? `${lead.space_name} · ${when}` : lead.space_name),
        ),
      )
      .child(stateMark(lead.status, 13))
      .when(many, (el) =>
        el
          .child(div().w(1).h(14).flex_none().bg(ISLAND.sep))
          // Narrow: one pill with the count of them all.
          .when(step >= 2, (d) => d.children(counts.map(([g, n]) => pill(g, n))))
          .when(step < 2, (d) =>
            d.child(
              div()
                .flex_none()
                .h(20)
                .px(7)
                .flex()
                .items_center()
                .rounded_full()
                .bg("#ffffff1a")
                .text_size(11.5)
                .font_semibold()
                .child(`${list.length}`),
            ),
          ),
      );
  }

  render() {
    const g = glass();
    const w = appWindow() ?? {};
    const allSpaces = spaces();
    const space = allSpaces.find((s) => s.active) ?? allSpaces[0];
    const blocked = agents().filter((a) => a.status === "blocked").length;

    if (!checking()) {
      const title = space ? `${space.name} — Herdr` : "Herdr";
      if (title !== this.lastTitle) {
        this.lastTitle = title;
        setWindowTitle(title);
      }
      const badge = blocked ? String(blocked) : null;
      if (badge !== this.lastBadge) {
        this.lastBadge = badge;
        setBadge(badge);
      }
    }

    const systemLights = w.platform === "macos" && w.titlebar === "none" && !w.fullscreen;

    const lights = h_flex()
      .id("mb-lights")
      .flex_none()
      .gap(8)
      .pl(4)
      .pr(10)
      .items_center()
      .on_hover((h, cx) => {
        this.lightsHover = h;
        cx.notify();
      })
      .child(trafficLight("mb-close", LIGHTS.close, LIGHTS.closeRing, "close", "window.close", this.lightsHover))
      .child(trafficLight("mb-min", LIGHTS.min, LIGHTS.minRing, "minus", "window.minimize", this.lightsHover))
      .child(trafficLight("mb-zoom", LIGHTS.zoom, LIGHTS.zoomRing, "expand", "window.maximize", this.lightsHover));

    const step = stepFor(unzoomed(this.width));
    const cpuLabel =
      host.cpu === null ? "—" : host.memUsed && step >= 3 ? `${host.cpu}%  ${host.memUsed}G` : `${host.cpu}%`;

    // Clear on a wallpaper, tinted over the Liquid Glass one (clearBars).
    const clear = clearBars();
    const fg = clear ? CLEAR : g;
    const island = this.island(step);
    // Narrowest: 편집 … 도움말 move into a ⋯ menu.
    const shownMenus = step > 0 ? MENU_BAR : MENU_BAR.slice(0, 2);
    const foldedMenus = step > 0 ? [] : MENU_BAR.slice(2).map((m) => m.id);

    // CPU, Spotlight and Control Center: clear like the menus, white words
    // straight on the wallpaper.
    const statusItem = (id, child, onDown, tip) => this.item(fg.hover, id, child, onDown, tip);
    const status = h_flex()
      .id("mb-status")
      .flex_none()
      .gap(1)
      .items_center()
      .text_size(12.5)
      .when(step >= 2, (el) =>
        el.child(
        statusItem(
          "mb-cpu",
          h_flex().gap(5).items_center().child(svg(ICON("monitor")).size(13).text_color(fg.text)).child(cpuLabel),
          OPEN.about,
          "CPU · 메모리 (이 컴퓨터에 관하여)",
        ),
      ))
      .child(statusItem("mb-spotlight", svg(ICON("search")).size(13).text_color(fg.text), OPEN.spotlight, "Spotlight"))
      .child(statusItem("mb-control", svg(ICON("control")).size(14).text_color(fg.text), OPEN.control, "제어 센터"));

    return h_flex()
      .id("mac-menubar")
      .size_full()
      .px(8)
      .gap(10)
      .items_center()
      .when(!clear, (el) => el.bg(g.bar))
      .text_color(fg.text)
      .text_size(13)
      .when(systemLights, (el) => el.pl(78))
      .on_size_change((size, cx) => {
        barWidth = size.width;
        fitPanel(size.width);
        const before = stepFor(unzoomed(this.width));
        this.width = size.width;
        if (stepFor(unzoomed(size.width)) !== before) cx.notify();
      })
      .child(
        h_flex()
          .flex_1()
          .min_w(0)
          .overflow_hidden()
          .items_center()
          .gap(1)
          .when(Boolean(w.buttons) && !systemLights, (el) => el.child(lights))
          .child(this.item(fg.hover, "mb-apple", svg(ICON("apple")).size(14).text_color(fg.text), (e) => openMenu("apple", e)))
          .children(
            shownMenus.map((m) =>
              this.item(
                fg.hover,
                `mb-${m.id}`,
                div().when(Boolean(m.bold), (d) => d.font_bold()).child(m.label),
                (e) => openMenu(m.id, e),
              ),
            ),
          )
          .when(foldedMenus.length > 0, (el) =>
            el.child(
              this.item(
                fg.hover,
                "mb-more",
                svg(ICON("more")).size(14).text_color(fg.text),
                (e) => openMenu("more", e, { bounds: e.bounds, folded: foldedMenus }),
                "편집 · 보기 · 윈도우 · 도움말",
              ),
            ),
          ),
      )
      .when(Boolean(island), (el) => el.child(island))
      .child(
        h_flex()
          .flex_1()
          .min_w(0)
          .justify_end()
          .items_center()
          .gap(1)
          .child(status)
          .child(
            this.item(fg.hover, "mb-clock", div().font_medium().child(clockText(this.clock, step)), OPEN.notifications, "알림 센터"),
          ),
      );
  }
}
