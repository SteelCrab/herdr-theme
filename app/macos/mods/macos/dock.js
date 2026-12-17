import { div, svg, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, checking, openOverlay, props, run, setAgentOrder, spaces } from "herdr";
import {
  ICON,
  activeSidePanel,
  glass,
  glassLight,
  isDark,
  spaceTile,
  statusWord,
  toggleSidePanel,
} from "./helpers.js";
import { OPEN, openMenu } from "./menus.js";
import { checkout, spaceIcon } from "./projects.js";

const URGENCY = { blocked: 0, done: 1, working: 2, idle: 3 };
const BASE = 44;
const MAG = [60, 52, 47]; // hovered, ±1, ±2

const MOTION = { duration: 140, easing: "ease-out" };

// The Dock panel: a Liquid Glass slab with Tahoe's large corner radius.
const PANEL = 62;
const PANEL_R = 24;

// Tahoe icons catch light on their top half, like the glass around them.
function shine(size) {
  const r = Math.round(size * 0.24);
  return div().absolute().top_0().left_0().right_0().h(Math.round(size / 2)).rounded_t(r).bg("#ffffff24");
}

export default class Dock {
  init() {
    this.hover = null;
  }

  sizeFor(order, key) {
    if (this.hover === null) return BASE;
    const i = order.indexOf(key);
    const h = order.indexOf(this.hover);
    if (i < 0 || h < 0) return BASE;
    return MAG[Math.abs(i - h)] ?? BASE;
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

    // Every icon in Dock order, for magnification distances.
    const order = [
      "finder",
      "launchpad",
      "terminal",
      "mission",
      ...allSpaces.map((s) => `space:${s.id}`),
      "new-space",
      ...sorted.map((a) => `agent:${a.address}`),
      "settings",
    ];

    const badge = (status, count) => {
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
      const size = this.sizeFor(order, key);
      const b = badge(opts.status, opts.count);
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
        .on_click(onClick)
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
          // macOS-style Dock menu, with 아이콘·색상 변경… first. Its height must be
          // known to sit above the Dock, so the git check runs before it opens.
          menu: (e, cx) => {
            const edge = vertical ? "left" : "bottom";
            const bounds = e?.bounds ?? null;
            cx.spawn(async () => {
              const git = await checkout(s);
              openMenu("dockspace", { bounds }, { space: s.id, bounds, edge, git }, edge);
            });
          },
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

    const sep = () =>
      vertical ? div().h(1).w(36).my(4).bg(g.sep) : div().w(1).h(36).mx(4).bg(g.sep);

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
      ...allSpaces.map(spaceItem),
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
      ...(sorted.length ? [sep(), ...sorted.map(agentIcon)] : []),
      sep(),
      icon("settings", "시스템 설정", plate("#a1a1a6", "#636366", "gear", "#ffffff", 0.58), () => run("app.settings")),
    ];

    const panel = (vertical ? v_flex() : h_flex())
      .id("mac-dock")
      .relative()
      .flex_none()
      .gap(5)
      .bg(g.dock)
      .border_1()
      .border_color(g.dockRing)
      .rounded(PANEL_R)
      .shadow_xl()
      .when(!vertical, (el) => el.h(PANEL).px(9).pb(4).items_end().children(glassLight(g, PANEL_R, PANEL)))
      .when(vertical, (el) => el.w(PANEL).py(9).pl(4).items_start())
      .on_hover((h, cx) => {
        if (!h && this.hover !== null) {
          this.hover = null;
          cx.notify();
        }
      })
      .children(items);

    return vertical
      ? h_flex().size_full().pl(6).items_center().child(panel)
      : v_flex().size_full().pb(6).items_center().justify_end().child(panel);
  }
}
