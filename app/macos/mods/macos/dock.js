import { div, svg, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, checking, openOverlay, props, run, setAgentOrder, spaces } from "herdr";
import {
  ICON,
  activeSidePanel,
  glass,
  glassLight,
  isDark,
  unzoomed,
  spaceTile,
  statusWord,
  toggleSidePanel,
} from "./helpers.js";
import { OPEN, openMenu } from "./menus.js";
import { checkout, spaceIcon } from "./projects.js";
import { activeAgents, openIslandList, programTile } from "./island.js";

const URGENCY = { blocked: 0, done: 1, working: 2, idle: 3 };
// Magnification as a share of the tile size: hovered, ±1, ±2.
const MAG = [1.36, 1.18, 1.07];
const GAP = 5;
const SEP = 9; // a 1px line with 4px on each side

// The Dock fits the window (its own length along the edge): the tiles
// shrink from 44 to 38 to 32 px; if that is not enough the agents fold into
// one tile (it opens the agent list), then the spaces into one tile (it
// opens Mission Control). FITS is tried in order; the first that fits wins.
const FITS = [
  { base: 44, agents: false, spaces: false },
  { base: 38, agents: false, spaces: false },
  { base: 32, agents: false, spaces: false },
  { base: 32, agents: true, spaces: false },
  { base: 32, agents: true, spaces: true },
];
function dockLength(fit, spaceCount, agentCount) {
  const tiles = 5 + (fit.spaces ? 1 : spaceCount) + 1 + (agentCount ? (fit.agents ? 1 : agentCount) : 0) + 1;
  const seps = agentCount ? 3 : 2;
  const magnified = Math.round(fit.base * (MAG[0] + 2 * MAG[1] + 2 * MAG[2] - 5));
  return 18 + tiles * fit.base + (tiles + seps - 1) * GAP + seps * SEP + magnified + 24;
}

const MOTION = { duration: 140, easing: "ease-out" };


// Tahoe icons catch light on their top half, like the glass around them.
function shine(size) {
  const r = Math.round(size * 0.24);
  return div().absolute().top_0().left_0().right_0().h(Math.round(size / 2)).rounded_t(r).bg("#ffffff24");
}

export default class Dock {
  init() {
    this.hover = null;
    this.room = Infinity;
  }

  sizeFor(order, key, base) {
    if (this.hover === null) return base;
    const i = order.indexOf(key);
    const h = order.indexOf(this.hover);
    if (i < 0 || h < 0) return base;
    const k = MAG[Math.abs(i - h)];
    return k ? Math.round(base * k) : base;
  }

  render(cx) {
    const g = glass();
    const dark = isDark();
    const vertical = props()?.edge === "left";
    const allSpaces = spaces();
    const active = allSpaces.find((s) => s.active);
    const side = activeSidePanel();

    const sorted = [...agents()].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      const ua = URGENCY[a.status] ?? 4;
      const ub = URGENCY[b.status] ?? 4;
      if (ua !== ub) return ua - ub;
      return b.seq - a.seq;
    });
    if (!checking()) setAgentOrder(sorted.map((a) => a.address));

    const room = unzoomed(this.room);
    const fit = FITS.find((f) => dockLength(f, allSpaces.length, sorted.length) <= room) ?? FITS[FITS.length - 1];
    const base = fit.base;
    const foldAgents = fit.agents && sorted.length > 1;
    const foldSpaces = fit.spaces && allSpaces.length > 1;
    const edge = vertical ? "left" : "bottom";

    // Every icon in Dock order, for magnification distances.
    const order = [
      "finder",
      "launchpad",
      "terminal",
      "mission",
      "remote",
      ...(foldSpaces ? ["spaces"] : allSpaces.map((s) => `space:${s.id}`)),
      "new-space",
      ...(foldAgents ? ["agents"] : sorted.map((a) => `agent:${a.address}`)),
      "settings",
    ];

    const badge = (status, count, total) => {
      // A folded tile: how many it holds, red when one of them needs you.
      if (total) {
        return div()
          .absolute()
          .top(-4)
          .right(-5)
          .min_w(17)
          .h(17)
          .px(4)
          .rounded_full()
          .bg(status === "blocked" ? "#ff3b30" : dark ? "#3a3a3c" : "#636366")
          .border_1()
          .border_color("#ffffff40")
          .flex()
          .items_center()
          .justify_center()
          .text_size(10.5)
          .font_bold()
          .text_color("#ffffff")
          .child(String(total));
      }
      if (status === "blocked") {
        return div()
          .absolute()
          .top(-4)
          .right(-5)
          .min_w(17)
          .h(17)
          .px(4)
          .rounded_full()
          .bg("#ff3b30")
          .border_1()
          .border_color("#ffffff40")
          .flex()
          .items_center()
          .justify_center()
          .text_size(10.5)
          .font_bold()
          .text_color("#ffffff")
          .child(count ? String(count) : "!");
      }
      if (status === "working") {
        return div()
          .absolute()
          .top(-4)
          .right(-5)
          .w(17)
          .h(17)
          .rounded_full()
          .bg(dark ? "#1c1c1e" : "#ffffff")
          .border_1()
          .border_color(dark ? "#ffffff33" : "#00000022")
          .flex()
          .items_center()
          .justify_center()
          .child(svg(ICON("spinner")).size(11).text_color(dark ? "#0a84ff" : "#007aff").spin(900));
      }
      if (status === "done") {
        return div()
          .absolute()
          .top(-3)
          .right(-3)
          .w(12)
          .h(12)
          .rounded_full()
          .bg("#30d158")
          .border_2()
          .border_color(dark ? "#2a2a2c" : "#f4f4f7");
      }
      return null;
    };

    // One Dock icon: a rounded tile that grows under the pointer, with a
    // running dot under (or beside) it.
    const icon = (key, tip, tile, onClick, opts = {}) => {
      const size = this.sizeFor(order, key, base);
      const b = badge(opts.status, opts.count, opts.total);
      const dot = opts.running
        ? div().w(4).h(4).rounded_full().bg(opts.activeDot ? g.text : g.dot).opacity(opts.activeDot ? 1 : 0.65)
        : div().w(4).h(4);
      const face = div()
        .id(`dock-face-${key}`)
        .relative()
        .w(size)
        .h(size)
        .transition("width", MOTION)
        .transition("height", MOTION)
        .rounded(Math.round(size * 0.24))
        .child(tile(size))
        .when(Boolean(b), (el) => el.child(b));
      const wrap = (vertical ? h_flex() : v_flex())
        .id(`dock-${key}`)
        .flex_none()
        .gap(3)
        .items_center()
        .cursor_pointer()
        .tooltip(tip)
        .on_hover((h, cx) => {
          if (h) this.hover = key;
          else if (this.hover === key) this.hover = null;
          cx.notify();
        })
        .when(Boolean(onClick), (el) => el.on_click(onClick))
        // A press that needs where the icon is (to open something beside it).
        .when(Boolean(opts.press), (el) =>
          el.on_mouse_down("left", (e, cx) => {
            cx.stop_propagation();
            opts.press(e);
          }),
        )
        .when(Boolean(opts.menu), (el) =>
          el.on_mouse_down("right", (e, cx) => {
            cx.stop_propagation();
            opts.menu(e, cx);
          }),
        );
      return vertical ? wrap.child(dot).child(face) : wrap.child(face).child(dot);
    };

    // A tile drawn like an app icon: gradient plate and a white glyph.
    const plate = (from, to, glyph, glyphColor = "#ffffff", ratio = 0.5) => (size) =>
      div()
        .relative()
        .size_full()
        .rounded(Math.round(size * 0.24))
        .bg(to)
        .border_1()
        .border_color("#ffffff40")
        .flex()
        .items_center()
        .justify_center()
        .child(shine(size))
        .child(svg(ICON(glyph)).size(Math.round(size * ratio)).text_color(glyphColor));

    // macOS-style Dock menu, with 아이콘·색상 변경… first. Its height must be
    // known to sit above the Dock, so the git check runs before it opens.
    const spaceMenu = (s) => (e, cx) => {
      const bounds = e?.bounds ?? null;
      cx.spawn(async () => {
        const git = await checkout(s);
        openMenu("dockspace", { bounds }, { space: s.id, bounds, edge, git }, edge);
      });
    };

    const spaceItem = (s) => {
      const meta = spaceTile(s);
      const tip = `${s.name}${s.machine ? ` @${s.machine}` : ""}${s.branch ? ` · ${s.branch}` : ""} — 탭 ${s.tabs?.length ?? 0}개${s.status ? ` · ${statusWord(s.status)}` : ""} (우클릭: 아이콘·색상 변경, 메뉴)`;
      const blockedHere = agents().filter((a) => a.space === s.id && a.status === "blocked").length;
      return icon(
        `space:${s.id}`,
        tip,
        (size) =>
          div()
            .relative()
            .size_full()
            .rounded(Math.round(size * 0.24))
            .bg(meta.to)
            .border_1()
            .border_color(s.active ? "#ffffffcc" : "#ffffff40")
            .flex()
            .items_center()
            .justify_center()
            .child(shine(size))
            .child(svg(spaceIcon(s, cx, this)).size(Math.round(size * 0.5)).text_color("#ffffff")),
        () => run("space.select", { id: s.id }),
        {
          running: true,
          activeDot: s.active,
          status: s.status,
          count: blockedHere,
          menu: spaceMenu(s),
        },
      );
    };

    const agentIcon = (a) =>
      icon(
        `agent:${a.address}`,
        `${a.program?.name || "에이전트"} — ${a.space_name} · ${statusWord(a.status)}`,
        (size) => {
          const tileBg = a.program?.tile ?? (dark ? "#1c1c1e" : "#2c2c2e");
          const glyph = a.program?.icon
            ? a.program.tint
              ? svg(a.program.icon).size(Math.round(size * 0.56)).text_color(a.program.color ?? "#ffffff")
              : image(a.program.icon).w(Math.round(size * 0.6)).h(Math.round(size * 0.6))
            : svg(ICON("terminal")).size(Math.round(size * 0.5)).text_color("#ffffff");
          return div()
            .relative()
            .size_full()
            .rounded(Math.round(size * 0.24))
            .bg(tileBg)
            .border_1()
            .border_color(a.focused ? "#ffffffcc" : "#ffffff40")
            .flex()
            .items_center()
            .justify_center()
            .child(shine(size))
            .child(glyph);
        },
        () => run("agent.focus", { terminal: a.address }),
        { running: true, activeDot: a.focused, status: a.status },
      );

    const sepLen = Math.round(base * 0.82);
    const sep = () =>
      vertical ? div().h(1).w(sepLen).my(4).bg(g.sep) : div().w(1).h(sepLen).mx(4).bg(g.sep);

    // Folded agents: the most urgent one's program, with the count. It
    // opens the agent list beside the Dock.
    const lead = activeAgents(sorted)[0] ?? sorted[0];
    const agentsTile = () =>
      icon(
        "agents",
        `에이전트 ${sorted.length}개 — 누르면 목록`,
        (size) =>
          div()
            .relative()
            .size_full()
            .rounded(Math.round(size * 0.24))
            .border_1()
            .border_color("#ffffff40")
            .child(programTile(lead, size))
            .child(shine(size)),
        null,
        {
          running: true,
          activeDot: sorted.some((a) => a.focused),
          status: sorted.some((a) => a.status === "blocked") ? "blocked" : null,
          total: sorted.length,
          press: (e) => openIslandList(e.bounds, edge),
        },
      );

    // Folded spaces: the active space's tile, with the count. It opens
    // Mission Control; a right-click opens the active space's menu.
    const spacesTile = () => {
      const s = active ?? allSpaces[0];
      return icon(
        "spaces",
        `스페이스 ${allSpaces.length}개 — 지금 ${s.name} (누르면 Mission Control)`,
        (size) =>
          div()
            .relative()
            .size_full()
            .rounded(Math.round(size * 0.24))
            .bg(spaceTile(s).to)
            .border_1()
            .border_color("#ffffffcc")
            .flex()
            .items_center()
            .justify_center()
            .child(shine(size))
            .child(svg(spaceIcon(s, cx, this)).size(Math.round(size * 0.5)).text_color("#ffffff")),
        () => OPEN.mission(),
        {
          running: true,
          activeDot: true,
          status: allSpaces.some((x) => x.status === "blocked") ? "blocked" : null,
          total: allSpaces.length,
          menu: spaceMenu(s),
        },
      );
    };

    const items = [
      icon("finder", "Finder — 파일 패널", plate("#6ac4ff", "#1a7cf5", "folder"), () => toggleSidePanel("files"), {
        running: side === "files",
        activeDot: side === "files",
      }),
      icon("launchpad", "Launchpad", plate("#9ea4b0", "#5f6672", "grid", "#ffffff", 0.46), () =>
        OPEN.launchpad(),
      ),
      icon(
        "terminal",
        "터미널 — 새 터미널 / 에이전트 (우클릭: 새 탭)",
        plate("#3a3a3c", "#111113", "terminal", "#f5f5f7"),
        () => openOverlay({ mod: "new-menu", kind: "popup", width: 250, height: 512 }),
        {
          running: true,
          activeDot: false,
          menu: () => run("tab.new", { space: active?.id }),
        },
      ),
      icon("mission", "Mission Control", plate("#7d7aff", "#4b48d6", "mission"), () =>
        OPEN.mission(),
      ),
      icon(
        "remote",
        "원격 연결 — SSH · 머신 (우클릭: 머신 추가)",
        plate("#64d2ff", "#1f8fa8", "remote"),
        () => OPEN.remote(),
        {
          running: allSpaces.some((s) => s.machine),
          activeDot: Boolean(active?.machine),
          menu: () => run("mod.open", { name: "machine-add" }),
        },
      ),
      sep(),
      ...(foldSpaces ? [spacesTile()] : allSpaces.map(spaceItem)),
      icon(
        "new-space",
        "새 스페이스",
        (size) =>
          div()
            .size_full()
            .rounded(Math.round(size * 0.24))
            .border_1()
            .border_color(g.tileRing)
            .bg(g.tile)
            .flex()
            .items_center()
            .justify_center()
            .child(svg(ICON("plus")).size(Math.round(size * 0.4)).text_color(g.text)),
        () => run("space.new"),
      ),
      ...(sorted.length ? [sep(), ...(foldAgents ? [agentsTile()] : sorted.map(agentIcon))] : []),
      sep(),
      icon("settings", "시스템 설정", plate("#a1a1a6", "#636366", "gear", "#ffffff", 0.58), () => run("app.settings")),
    ];

    // The slab follows the tile size (62px and radius 24 at 44px tiles).
    const slab = base + 18;
    const slabR = Math.round(slab * 0.39);
    const panel = (vertical ? v_flex() : h_flex())
      .id("mac-dock")
      .relative()
      .flex_none()
      .gap(GAP)
      .bg(g.dock)
      .border_1()
      .border_color(g.dockRing)
      .rounded(slabR)
      .shadow_xl()
      .when(!vertical, (el) => el.h(slab).px(9).pb(4).items_end().children(glassLight(g, slabR, slab)))
      .when(vertical, (el) => el.w(slab).py(9).pl(4).items_start())
      .on_hover((h, cx) => {
        if (!h && this.hover !== null) {
          this.hover = null;
          cx.notify();
        }
      })
      .children(items);

    // The room along the edge (window pixels) decides the fit (FITS).
    const measure = (el) =>
      el.on_size_change((size, cx) => {
        const room = Math.round(vertical ? size.height : size.width);
        if (Math.abs(room - this.room) < 2) return;
        this.room = room;
        cx.notify();
      });
    return vertical
      ? measure(h_flex().id("mac-dock-area").size_full().pl(6).items_center()).child(panel)
      : measure(v_flex().id("mac-dock-area").size_full().pb(6).items_center().justify_end()).child(panel);
  }
}
