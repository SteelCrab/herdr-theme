import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { panes, props, run, theme, openOverlay } from "herdr";
import { shortPath, userName, programGraphic } from "./helpers.js";
import { linuxTelemetry } from "./topbar.js";

export default class HeaderBar {
  init() {
    this.hovered = false;
  }

  ctrlBtn(t, id, icon, tip, onClick, isClose = false, focused = false) {
    const closeBg = focused ? t.accent : t.hover;
    const closeColor = focused ? "#ffffff" : t.muted;
    return div()
      .id(id)
      .w(21)
      .h(21)
      .flex_none()
      .rounded_full()
      .flex()
      .items_center()
      .justify_center()
      .cursor_pointer()
      .tooltip(tip)
      .bg(isClose ? closeBg : t.hover)
      .text_color(isClose ? closeColor : t.muted)
      .hover((s) =>
        s
          .bg(isClose ? "#ff6633" : t.input)
          .text_color("#ffffff"),
      )
      .on_click((_e, cx) => {
        cx.stop_propagation();
        onClick();
      })
      .child(svg(`mods/linux/icons/${icon}.svg`).size(11.5));
  }

  render() {
    const paneId = props()?.pane;
    const all = panes();
    const p = all.find((x) => x.pane === paneId);
    if (!p) return div();

    const t = theme();
    const focused = Boolean(p.focused);
    const zoomed = Boolean(p.zoomed);
    const where = shortPath(p.cwd) || "~";
    const host = linuxTelemetry.host || "ubuntu";
    const user = userName();

    const rawTitle =
      p.title && p.title !== p.terminal && !/^t\d+$/.test(p.title) ? p.title : null;

    let mainLabel = "";
    let subLabel = "";
    if (p.mod) {
      mainLabel = p.name || p.title || p.mod;
    } else if (p.program?.shell && !p.name) {
      mainLabel = `${user}@${host}: ${where}`;
    } else {
      mainLabel = p.name || p.program?.name || rawTitle || "Terminal";
      subLabel = where;
    }

    const tabPaneCount = all.filter((o) => o.tab === p.tab).length;

    return h_flex()
      .id(`yaru-hb-${paneId}`)
      .size_full()
      .rounded_t(9)
      .pl(11)
      .pr(8)
      .gap(8)
      .items_center()
      .bg(focused ? t.raised : t.surface)
      .border_b_1()
      .border_color(t.border)
      .text_size(12.3)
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
        // Left: active focus dot + program icon
        h_flex()
          .flex_none()
          .gap(7)
          .items_center()
          .child(
            div()
              .w(7)
              .h(7)
              .rounded_full()
              .bg(focused ? t.accent : t.dim),
          )
          .child(
            div()
              .opacity(focused ? 1 : 0.7)
              .child(programGraphic(p.program, 14, focused ? t.foreground : t.muted)),
          ),
      )
      .child(
        // Center-left: GTK Headerbar title + cwd + git branch badge
        h_flex()
          .flex_1()
          .min_w(0)
          .gap(7)
          .items_center()
          .child(
            div()
              .max_w(300)
              .truncate()
              .font_semibold()
              .text_color(focused ? t.foreground : t.muted)
              .child(mainLabel),
          )
          .when(Boolean(subLabel), (el) =>
            el.child(
              div()
                .flex_shrink(1)
                .min_w(0)
                .truncate()
                .text_color(t.dim)
                .child(subLabel),
            ),
          )
          .when(Boolean(p.branch), (el) =>
            el.child(
              h_flex()
                .flex_none()
                .h(18)
                .px(6)
                .gap(4)
                .items_center()
                .rounded_full()
                .bg(t.surface)
                .border_1()
                .border_color(t.border)
                .text_size(10.8)
                .text_color(t.muted)
                .child(svg("mods/linux/icons/git.svg").size(10.5).text_color(t.accent))
                .child(div().max_w(110).truncate().child(p.branch)),
            ),
          )
          .when(zoomed, (el) =>
            el.child(
              h_flex()
                .id(`yaru-unzoom-${paneId}`)
                .flex_none()
                .h(19)
                .px(7)
                .gap(4)
                .items_center()
                .rounded_full()
                .bg("#e9542029")
                .text_size(10.8)
                .font_semibold()
                .text_color(t.accent)
                .cursor_pointer()
                .tooltip("모든 분할 창 보기 (Ctrl+Shift+Z)")
                .on_click((_e, cx) => {
                  cx.stop_propagation();
                  run("pane.zoom", { pane: paneId });
                })
                .child(`최대화됨 · ${tabPaneCount}`),
            ),
          ),
      )
      .when(p.status === "working", (el) =>
        el.child(
          svg("mods/linux/icons/spinner.svg")
            .size(12)
            .flex_none()
            .text_color(t.working)
            .spin(900),
        ),
      )
      .when(p.status === "blocked", (el) =>
        el.child(
          div()
            .flex_none()
            .px(7)
            .h(18)
            .rounded_full()
            .bg("#f661512e")
            .text_size(10.5)
            .font_semibold()
            .text_color(t.blocked)
            .flex()
            .items_center()
            .child("입력 대기"),
        ),
      )
      .when(p.status === "done", (el) =>
        el.child(div().w(7).h(7).flex_none().rounded_full().bg(t.done)),
      )
      .child(
        // Right: Yaru circular window controls
        h_flex()
          .flex_none()
          .gap(5)
          .items_center()
          .when(this.hovered, (el) =>
            el
              .child(
                this.ctrlBtn(t, `yaru-sr-${paneId}`, "split-right", "우측 분할", () =>
                  run("pane.split", { direction: "right", pane: paneId }),
                ),
              )
              .child(
                this.ctrlBtn(t, `yaru-sd-${paneId}`, "split-down", "하단 분할", () =>
                  run("pane.split", { direction: "down", pane: paneId }),
                ),
              ),
          )
          .child(
            this.ctrlBtn(t, `yaru-min-${paneId}`, "min", "탭 최소화 (Settle)", () =>
              run("tab.settle", { id: p.tab }),
            ),
          )
          .child(
            this.ctrlBtn(
              t,
              `yaru-max-${paneId}`,
              zoomed ? "restore" : "max",
              zoomed ? "원래 크기로" : "창 최대화 (Zoom)",
              () => run("pane.zoom", { pane: paneId }),
            ),
          )
          .child(
            this.ctrlBtn(
              t,
              `yaru-close-${paneId}`,
              "close",
              "창 닫기",
              () => run("pane.close", { pane: paneId }),
              true,
              focused,
            ),
          ),
      );
  }
}
