import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { spaces, panes, focused, run, theme, openOverlay } from "herdr";
import {
  shortPath,
  programGraphic,
  leadPane,
  tabLabel,
  statusColor,
} from "./helpers.js";

export default class TabBar {
  init() {
    this.wheelAt = 0;
  }

  render() {
    const t = theme();
    const space = spaces().find((s) => s.active) ?? spaces()[0];
    if (!space) return div();

    const allPanes = panes();
    const visibleTabs = space.tabs.filter((c) => !c.settled);
    const settledTabs = space.tabs.filter((c) => c.settled);
    const tabsToShow = visibleTabs.length ? visibleTabs : space.tabs;
    const focPane = focused()?.pane;

    const renderTab = (c) => {
      const lead = leadPane(allPanes, c.id);
      const title = tabLabel(c, lead);
      const where = shortPath(lead?.cwd);
      const st = c.status;

      return h_flex()
        .id(`gtk-tab-${c.id}`)
        .flex_shrink(1)
        .max_w(240)
        .min_w(84)
        .h(28)
        .pl(8)
        .pr(6)
        .gap(6)
        .items_center()
        .rounded(7)
        .border_1()
        .cursor_pointer()
        .text_size(12.2)
        .bg(c.active ? t.raised : "#00000000")
        .border_color(c.active ? t.accent : "#00000000")
        .when(!c.active, (el) => el.hover((s) => s.bg(t.hover).border_color(t.border)))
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
        .child(programGraphic(lead?.program, 14, c.active ? t.foreground : t.muted))
        .child(
          div()
            .flex_1()
            .min_w(0)
            .truncate()
            .font_medium()
            .text_color(c.active ? t.foreground : t.muted)
            .child(title),
        )
        .when(Boolean(where) && title !== where, (el) =>
          el.child(
            div()
              .max_w(72)
              .truncate()
              .text_size(11)
              .text_color(t.dim)
              .child(where),
          ),
        )
        .when(c.panes > 1, (el) =>
          el.child(
            div()
              .px(4)
              .h(15)
              .rounded(4)
              .bg(t.surface)
              .text_size(10)
              .text_color(t.dim)
              .flex()
              .items_center()
              .child(`${c.panes}`),
          ),
        )
        .when(st === "working", (el) =>
          el.child(
            svg("mods/linux/icons/spinner.svg")
              .size(11)
              .flex_none()
              .text_color(t.working)
              .spin(900),
          ),
        )
        .when(st === "blocked" || st === "done", (el) =>
          el.child(
            div()
              .w(7)
              .h(7)
              .flex_none()
              .rounded_full()
              .bg(statusColor(st, t)),
          ),
        )
        .child(
          div()
            .id(`gtk-tab-x-${c.id}`)
            .w(17)
            .h(17)
            .flex_none()
            .rounded_full()
            .flex()
            .items_center()
            .justify_center()
            .text_color(t.dim)
            .hover((s) => s.bg(t.accent).text_color("#ffffff"))
            .on_click((_e, cx) => {
              cx.stop_propagation();
              run("tab.close", { id: c.id });
            })
            .child(svg("mods/linux/icons/close.svg").size(10)),
        );
    };

    const actionBtn = (id, icon, tip, onClick) =>
      div()
        .id(id)
        .w(26)
        .h(26)
        .flex_none()
        .rounded(7)
        .flex()
        .items_center()
        .justify_center()
        .cursor_pointer()
        .tooltip(tip)
        .text_color(t.muted)
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click(onClick)
        .child(svg(`mods/linux/icons/${icon}.svg`).size(13));

    return h_flex()
      .id("gtk-tabbar-wrap")
      .size_full()
      .px(8)
      .pt(6)
      .pb(2)
      .items_center()
      .on_scroll_wheel((e) => {
        const now = Date.now();
        if (now - this.wheelAt < 100) return;
        const dy = e.delta_lines ? e.delta_lines.y : e.delta?.y ?? 0;
        if (!dy) return;
        this.wheelAt = now;
        run(dy > 0 ? "tab.prev" : "tab.next");
      })
      .child(
        h_flex()
          .size_full()
          .px(4)
          .gap(4)
          .items_center()
          .rounded(10)
          .bg(t.surface)
          .border_1()
          .border_color(t.border)
          .child(
            h_flex()
              .flex_1()
              .min_w(0)
              .gap(4)
              .items_center()
              .overflow_x_scroll()
              .children(tabsToShow.map(renderTab)),
          )
          .when(settledTabs.length > 0, (el) =>
            el.child(
              h_flex()
                .id("gtk-settled-pill")
                .h(23)
                .px(8)
                .gap(4)
                .flex_none()
                .items_center()
                .rounded_full()
                .bg(t.raised)
                .border_1()
                .border_color(t.border)
                .cursor_pointer()
                .tooltip("최소화된 탭 복원")
                .text_size(11)
                .text_color(t.muted)
                .hover((s) => s.border_color(t.accent).text_color(t.foreground))
                .on_click(() => {
                  const target = settledTabs[settledTabs.length - 1];
                  run("tab.unsettle", { id: target.id });
                  run("tab.select", { id: target.id });
                })
                .child(svg("mods/linux/icons/min.svg").size(11))
                .child(`${settledTabs.length} 최소화`),
            ),
          )
          .child(
            h_flex()
              .flex_none()
              .gap(2)
              .items_center()
              .child(
                actionBtn("gtk-new-tab", "plus", "새 터미널 탭 (Ctrl+Shift+T)", () =>
                  run("tab.new", { space: space.id }),
                ),
              )
              .child(
                actionBtn("gtk-new-agent", "chevron-down", "코딩 에이전트 / 워크트리 실행", () =>
                  openOverlay({ mod: "new-menu", kind: "popup", width: 250, height: 512 }),
                ),
              )
              .when(Boolean(focPane), (el) =>
                el
                  .child(div().w(1).h(16).mx(2).bg(t.border))
                  .child(
                    actionBtn("gtk-split-r", "split-right", "우측 분할 (Ctrl+Shift+O)", () =>
                      run("pane.split", { direction: "right", pane: focPane }),
                    ),
                  )
                  .child(
                    actionBtn("gtk-split-d", "split-down", "하단 분할 (Ctrl+Shift+E)", () =>
                      run("pane.split", { direction: "down", pane: focPane }),
                    ),
                  ),
              ),
          ),
      );
  }
}
