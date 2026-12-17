import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { openOverlay, panes, props, run, theme } from "herdr";
import { ICON, LIGHTS, glass, programGraphic, shortPath, userName } from "./helpers.js";

// Each pane is a macOS Tahoe window: traffic lights on the left (close the
// pane, minimize the tab, zoom the pane), the title centered, status on the
// right. The title bar shares the window's background with no divider, so
// focus shows in the lights and the title's color.
export default class TitleBar {
  init() {
    this.hovered = false;
    this.lightsHover = false;
  }

  light(id, color, ring, glyph, tip, onClick, on, g) {
    return div()
      .id(id)
      .w(12)
      .h(12)
      .flex_none()
      .rounded_full()
      .bg(on ? color : g.idleLight)
      .border_1()
      .border_color(on ? ring : g.idleRing)
      .flex()
      .items_center()
      .justify_center()
      .cursor_pointer()
      .tooltip(tip)
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => {
        cx.stop_propagation();
        onClick();
      })
      .when(this.lightsHover, (el) => el.child(svg(ICON(glyph)).size(8).text_color(LIGHTS.glyph)));
  }

  tool(t, id, icon, tip, onClick) {
    return div()
      .id(id)
      .w(24)
      .h(20)
      .flex_none()
      .rounded_full()
      .flex()
      .items_center()
      .justify_center()
      .cursor_pointer()
      .tooltip(tip)
      .text_color(t.dim)
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_click((_e, cx) => {
        cx.stop_propagation();
        onClick();
      })
      .child(svg(ICON(icon)).size(12.5));
  }

  render() {
    const paneId = props()?.pane;
    const all = panes();
    const p = all.find((x) => x.pane === paneId);
    if (!p) return div();

    const t = theme();
    const g = glass();
    const focused = Boolean(p.focused);
    const zoomed = Boolean(p.zoomed);
    const where = shortPath(p.cwd) || "~";
    const rawTitle = p.title && p.title !== p.terminal && !/^t\d+$/.test(p.title) ? p.title : null;
    const lit = focused || this.lightsHover;

    // macOS Terminal titles read "user — ~/folder — zsh".
    let title;
    let sub = "";
    if (p.mod) {
      title = p.name || p.title || p.mod;
    } else if (p.program?.shell && !p.name) {
      title = `${userName()} — ${where}`;
      sub = p.program?.name ?? "";
    } else {
      title = p.name || p.program?.name || rawTitle || "Terminal";
      sub = where;
    }
    const siblings = all.filter((o) => o.tab === p.tab).length;

    return h_flex()
      .id(`mac-tb-${paneId}`)
      .size_full()
      .px(12)
      .items_center()
      .bg(t.background)
      .text_size(12.5)
      .on_hover((h, cx) => {
        this.hovered = h;
        cx.notify();
      })
      .on_click((e) => {
        if (e.click_count >= 2) run("pane.zoom", { pane: paneId });
        else run("pane.focus", { pane: paneId });
      })
      .on_mouse_down("right", (_e, cx) => {
        cx.stop_propagation();
        openOverlay({
          mod: "menu",
          kind: "popup",
          width: 220,
          props: { tab: "pane", target: { pane: paneId, terminal: p.terminal } },
        });
      })
      .child(
        h_flex()
          .id(`mac-tb-lights-${paneId}`)
          .w(120)
          .flex_none()
          .gap(8)
          .items_center()
          .on_hover((h, cx) => {
            this.lightsHover = h;
            cx.notify();
          })
          .child(
            this.light(`mac-close-${paneId}`, LIGHTS.close, LIGHTS.closeRing, "close", "창 닫기", () =>
              run("pane.close", { pane: paneId }), lit, g),
          )
          .child(
            this.light(`mac-min-${paneId}`, LIGHTS.min, LIGHTS.minRing, "minus", "탭 최소화", () =>
              run("tab.settle", { id: p.tab }), lit, g),
          )
          .child(
            this.light(
              `mac-zoom-${paneId}`,
              LIGHTS.zoom,
              LIGHTS.zoomRing,
              "expand",
              zoomed ? "원래 크기로" : "확대",
              () => run("pane.zoom", { pane: paneId }),
              lit,
              g,
            ),
          ),
      )
      .child(
        h_flex()
          .flex_1()
          .min_w(0)
          .gap(6)
          .items_center()
          .justify_center()
          .child(div().opacity(focused ? 1 : 0.6).child(programGraphic(p.program, 13, t.muted)))
          .child(
            div()
              .min_w(0)
              .truncate()
              .font_semibold()
              .text_color(focused ? t.foreground : t.dim)
              .child(title),
          )
          .when(Boolean(sub), (el) =>
            el.child(
              div()
                .flex_shrink(1)
                .min_w(0)
                .truncate()
                .text_color(t.dim)
                .child(`— ${sub}`),
            ),
          )
          .when(zoomed && siblings > 1, (el) =>
            el.child(
              div()
                .id(`mac-unzoom-${paneId}`)
                .flex_none()
                .h(17)
                .px(7)
                .rounded_full()
                .bg(t.selected)
                .text_size(10.5)
                .font_medium()
                .text_color(t.accent)
                .flex()
                .items_center()
                .cursor_pointer()
                .tooltip("모든 창 보기")
                .on_click((_e, cx) => {
                  cx.stop_propagation();
                  run("pane.zoom", { pane: paneId });
                })
                .child(`확대됨 · ${siblings}`),
            ),
          ),
      )
      .child(
        h_flex()
          .w(120)
          .flex_none()
          .gap(4)
          .items_center()
          .justify_end()
          .when(this.hovered, (el) =>
            el
              .child(this.tool(t, `mac-sr-${paneId}`, "split-right", "오른쪽으로 분할", () =>
                run("pane.split", { direction: "right", pane: paneId })))
              .child(this.tool(t, `mac-sd-${paneId}`, "split-down", "아래로 분할", () =>
                run("pane.split", { direction: "down", pane: paneId }))),
          )
          .when(!this.hovered && Boolean(p.branch), (el) =>
            el.child(
              h_flex()
                .min_w(0)
                .gap(3)
                .items_center()
                .text_size(11)
                .text_color(t.dim)
                .child(svg(ICON("git")).size(10.5))
                .child(div().max_w(80).truncate().child(p.branch)),
            ),
          )
          .when(p.status === "working", (el) =>
            el.child(svg(ICON("spinner")).size(12).flex_none().text_color(t.working).spin(900)),
          )
          .when(p.status === "blocked", (el) =>
            el.child(
              div()
                .flex_none()
                .h(17)
                .px(7)
                .rounded_full()
                .bg(t.blocked)
                .text_size(10.5)
                .font_semibold()
                .text_color("#ffffff")
                .flex()
                .items_center()
                .child("입력 필요"),
            ),
          )
          .when(p.status === "done", (el) =>
            el.child(div().w(7).h(7).flex_none().rounded_full().bg(t.done)),
          ),
      );
  }
}
