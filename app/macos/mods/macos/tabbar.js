import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { focused, openOverlay, panes, run, spaces, theme } from "herdr";
import {
  ICON,
  activeSidePanel,
  glass,
  keyHint,
  leadPane,
  programGraphic,
  shortPath,
  spaceTile,
  statusColor,
  tabLabel,
  toggleSidePanel,
} from "./helpers.js";
import { OPEN } from "./menus.js";

// A Safari-style tab strip floating over the wallpaper: the space on the left,
// equal-width tabs in the middle, actions on the right.
export default class TabBar {
  init() {
    this.wheelAt = 0;
    this.hoverTab = null;
  }

  render() {
    const t = theme();
    const g = glass();
    const all = spaces();
    const space = all.find((s) => s.active) ?? all[0];
    if (!space) return div();
    const spaceIndex = all.indexOf(space);
    const meta = spaceTile(space, spaceIndex);
    const allPanes = panes();
    const shown = space.tabs.filter((c) => !c.settled);
    const settled = space.tabs.filter((c) => c.settled);
    const tabs = shown.length ? shown : space.tabs;
    const focPane = focused()?.pane;
    const side = activeSidePanel();

    const tool = (id, icon, tip, onClick, on = false) =>
      div()
        .id(id)
        .w(28)
        .h(24)
        .flex_none()
        .rounded(6)
        .flex()
        .items_center()
        .justify_center()
        .cursor_pointer()
        .tooltip(tip)
        .bg(on ? g.press : "#00000000")
        .text_color(on ? t.accent : g.muted)
        .hover((s) => s.bg(g.hover).text_color(g.text))
        .on_click(onClick)
        .child(svg(ICON(icon)).size(14));

    const renderTab = (c) => {
      const lead = leadPane(allPanes, c.id);
      const title = tabLabel(c, lead);
      const where = shortPath(lead?.cwd);
      const hovered = this.hoverTab === c.id;
      const st = c.status;
      return h_flex()
        .id(`mac-tab-${c.id}`)
        .flex_1()
        .min_w(90)
        .max_w(260)
        .h(26)
        .px(6)
        .gap(6)
        .items_center()
        .rounded(7)
        .cursor_pointer()
        .text_size(12.5)
        .bg(c.active ? t.background : "#00000000")
        .border_1()
        .border_color(c.active ? t.border : "#00000000")
        .when(c.active, (el) => el.shadow_sm())
        .when(!c.active, (el) => el.hover((s) => s.bg(g.hover)))
        .on_hover((h, cx) => {
          if (h) this.hoverTab = c.id;
          else if (this.hoverTab === c.id) this.hoverTab = null;
          cx.notify();
        })
        .on_click((e) => {
          if (e.click_count >= 2) run("tab.rename", { id: c.id });
          else run("tab.select", { id: c.id });
        })
        .on_mouse_down("middle", (_e, cx) => {
          cx.stop_propagation();
          run("tab.close", { id: c.id });
        })
        .on_mouse_down("right", (_e, cx) => {
          cx.stop_propagation();
          openOverlay({
            mod: "menu",
            kind: "popup",
            width: 200,
            props: { tab: "tab", target: { id: c.id, space: space.id } },
          });
        })
        .child(
          // macOS puts a tab's close button on its left, shown on hover.
          div()
            .id(`mac-tab-x-${c.id}`)
            .w(16)
            .h(16)
            .flex_none()
            .rounded(4)
            .flex()
            .items_center()
            .justify_center()
            .text_color(t.dim)
            .hover((s) => s.bg(g.hover).text_color(t.foreground))
            .on_click((_e, cx) => {
              cx.stop_propagation();
              run("tab.close", { id: c.id });
            })
            .when(hovered, (el) => el.child(svg(ICON("close")).size(9))),
        )
        .child(
          h_flex()
            .flex_1()
            .min_w(0)
            .gap(6)
            .items_center()
            .justify_center()
            .child(programGraphic(lead?.program, 13, c.active ? t.foreground : t.muted))
            .child(
              div()
                .min_w(0)
                .truncate()
                .when(c.active, (d) => d.font_medium())
                .text_color(c.active ? t.foreground : g.muted)
                .child(title),
            )
            .when(Boolean(where) && where !== title && c.active, (el) =>
              el.child(div().max_w(90).truncate().text_size(11.5).text_color(t.dim).child(where)),
            ),
        )
        .child(
          div()
            .w(16)
            .flex_none()
            .flex()
            .items_center()
            .justify_center()
            .when(st === "working", (el) =>
              el.child(svg(ICON("spinner")).size(11).text_color(t.working).spin(900)),
            )
            .when(st === "blocked" || st === "done", (el) =>
              el.child(div().w(7).h(7).rounded_full().bg(statusColor(st, t))),
            )
            .when(!st && c.panes > 1, (el) =>
              el.child(div().text_size(10.5).text_color(t.dim).child(`${c.panes}`)),
            ),
        );
    };

    return h_flex()
      .id("mac-tabbar")
      .size_full()
      .px(5)
      .gap(6)
      .items_center()
      .rounded(10)
      .bg(g.strip)
      .border_1()
      .border_color(g.stripRing)
      .on_scroll_wheel((e) => {
        const now = Date.now();
        if (now - this.wheelAt < 100) return;
        const dy = e.delta_lines ? e.delta_lines.y : e.delta?.y ?? 0;
        if (!dy) return;
        this.wheelAt = now;
        run(dy > 0 ? "tab.prev" : "tab.next");
      })
      .child(
        tool("mac-sidebar", "sidebar", "Finder 파일 패널", () => toggleSidePanel("files"), side === "files"),
      )
      .child(
        h_flex()
          .id("mac-space-chip")
          .flex_none()
          .h(24)
          .pl(4)
          .pr(8)
          .gap(6)
          .items_center()
          .rounded(6)
          .cursor_pointer()
          .tooltip("Mission Control (우클릭: 스페이스 메뉴)")
          .hover((s) => s.bg(g.hover))
          .on_click(() => OPEN.mission())
          .on_mouse_down("right", (_e, cx) => {
            cx.stop_propagation();
            openOverlay({
              mod: "menu",
              kind: "popup",
              width: 210,
              props: { tab: "space", target: { id: space.id } },
            });
          })
          .child(
            div()
              .w(18)
              .h(18)
              .rounded(5)
              .bg(meta.to)
              .flex()
              .items_center()
              .justify_center()
              .text_size(10.5)
              .font_bold()
              .text_color("#ffffff")
              .child(meta.mark),
          )
          .child(div().max_w(150).truncate().text_size(12.5).font_semibold().text_color(g.text).child(space.name))
          .when(Boolean(space.machine), (el) =>
            el.child(div().text_size(11).text_color(t.accent).child(`@${space.machine}`)),
          )
          .when(Boolean(space.branch), (el) =>
            el.child(
              h_flex()
                .gap(3)
                .items_center()
                .text_size(11.5)
                .text_color(g.muted)
                .child(svg(ICON("git")).size(11))
                .child(div().max_w(120).truncate().child(space.branch)),
            ),
          ),
      )
      .child(div().w(1).h(16).bg(g.sep))
      .child(
        h_flex()
          .flex_1()
          .min_w(0)
          .gap(3)
          .items_center()
          .overflow_x_scroll()
          .children(tabs.map(renderTab)),
      )
      .when(settled.length > 0, (el) =>
        el.child(
          h_flex()
            .id("mac-settled")
            .flex_none()
            .h(22)
            .px(8)
            .gap(4)
            .items_center()
            .rounded(6)
            .cursor_pointer()
            .tooltip("최소화한 탭 되살리기")
            .text_size(11.5)
            .text_color(g.muted)
            .bg(g.hover)
            .hover((s) => s.bg(g.press).text_color(g.text))
            .on_click(() => {
              const last = settled[settled.length - 1];
              run("tab.unsettle", { id: last.id });
              run("tab.select", { id: last.id });
            })
            .child(svg(ICON("minus")).size(10))
            .child(`${settled.length}`),
        ),
      )
      .child(
        h_flex()
          .flex_none()
          .gap(1)
          .items_center()
          .child(tool("mac-new-tab", "plus", `새 탭 ${keyHint("tab.new")}`.trim(), () => run("tab.new", { space: space.id })))
          .child(
            tool("mac-new-agent", "chevron-down", "에이전트 · 워크트리 시작", () =>
              openOverlay({ mod: "new-menu", kind: "popup", width: 250, height: 512 }),
            ),
          )
          .when(Boolean(focPane), (el) =>
            el
              .child(div().w(1).h(16).mx(3).bg(g.sep))
              .child(
                tool("mac-split-r", "split-right", `오른쪽으로 분할 ${keyHint("pane.split:right")}`.trim(), () =>
                  run("pane.split", { direction: "right", pane: focPane }),
                ),
              )
              .child(
                tool("mac-split-d", "split-down", `아래로 분할 ${keyHint("pane.split:down")}`.trim(), () =>
                  run("pane.split", { direction: "down", pane: focPane }),
                ),
              ),
          )
          .child(div().w(1).h(16).mx(3).bg(g.sep))
          .child(
            tool("mac-changes", "git", "Git 변경사항 패널", () => toggleSidePanel("changes"), side === "changes"),
          ),
      );
  }
}
