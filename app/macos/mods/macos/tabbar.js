import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { focused, openOverlay, panes, run, spaces, theme } from "herdr";
import {
  CLEAR,
  ICON,
  activeSidePanel,
  clearBars,
  unzoomed,
  glass,
  glassLight,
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
import { spaceIcon } from "./projects.js";

// The strip's height in the layout (`tabs` block).
const BAR_H = 38;
// Tabs and the space chip; the glass pills are taller than the bare items.
const TAB_H = 30;

// The strip narrows in steps, by its own width (logical pixels):
//   3  everything;
//   2  the space chip without branch and machine, the active tab without
//      its folder, narrower tabs;
//   1  the space chip as its icon only, no split buttons;
//   0  the other tabs as their icons only, no agent menu.
const STEPS = [560, 760, 1000];
const stepFor = (width) => STEPS.filter((w) => width >= w).length;

// A Safari-style tab strip: the space on the left, capsule tabs in the
// middle, actions on the right. On a wallpaper it has no fill of its own
// (like the menu bar above it): words and icons are white, and only the
// space chip and the active tab are Liquid Glass pills. Over the Liquid
// Glass wallpaper the whole strip is one glass capsule instead.
export default class TabBar {
  init() {
    this.wheelAt = 0;
    this.hoverTab = null;
    this.width = Infinity;
  }

  render(cx) {
    const t = theme();
    const g = glass();
    const all = spaces();
    const space = all.find((s) => s.active) ?? all[0];
    if (!space) return div();
    const meta = spaceTile(space);
    const allPanes = panes();
    const shown = space.tabs.filter((c) => !c.settled);
    const settled = space.tabs.filter((c) => c.settled);
    const tabs = shown.length ? shown : space.tabs;
    const focPane = focused()?.pane;
    const side = activeSidePanel();
    const step = stepFor(unzoomed(this.width));
    const clear = clearBars();
    // Colors for what sits on the strip itself (not inside a glass pill).
    const on = clear ? CLEAR : { text: g.text, muted: g.muted, dim: t.dim, hover: g.hover, press: g.press, sep: g.sep };

    const tool = (id, icon, tip, onClick, pressed = false) =>
      div()
        .id(id)
        .w(30)
        .h(26)
        .flex_none()
        .rounded_full()
        .flex()
        .items_center()
        .justify_center()
        .cursor_pointer()
        .tooltip(tip)
        .bg(pressed ? on.press : "#00000000")
        .text_color(pressed ? (clear ? on.text : t.accent) : on.muted)
        .hover((s) => s.bg(on.hover).text_color(on.text))
        .on_click(onClick)
        .child(svg(ICON(icon)).size(14));

    const renderTab = (c) => {
      const lead = leadPane(allPanes, c.id);
      const title = tabLabel(c, lead);
      const where = shortPath(lead?.cwd);
      const hovered = this.hoverTab === c.id;
      const st = c.status;
      // The active tab is a glass pill with the appearance's colors; the
      // others take the strip's.
      const fg = c.active ? { text: g.text, muted: g.text, dim: t.dim, hover: g.hover } : on;
      const iconOnly = step === 0 && !c.active;
      return h_flex()
        .id(`mac-tab-${c.id}`)
        .when(!iconOnly, (el) => el.flex_1().min_w([44, 44, 64, 90][step]).max_w(260))
        .when(iconOnly, (el) => el.flex_none().w(52).tooltip(title))
        .h(clear ? TAB_H : 28)
        .px(7)
        .gap(6)
        .items_center()
        .rounded_full()
        .cursor_pointer()
        .text_size(12.5)
        .bg(c.active ? (clear ? g.raised : g.pill) : "#00000000")
        .border_1()
        .border_color(c.active ? (clear ? g.raisedRing : g.pillRing) : "#00000000")
        .when(c.active, (el) => el.shadow_sm())
        .when(!c.active, (el) => el.hover((s) => s.bg(on.hover)))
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
        .when(!iconOnly, (el) =>
          el.child(
          // macOS puts a tab's close button on its left, shown on hover.
          div()
            .id(`mac-tab-x-${c.id}`)
            .w(16)
            .h(16)
            .flex_none()
            .rounded_full()
            .flex()
            .items_center()
            .justify_center()
            .text_color(fg.dim)
            .hover((s) => s.bg(fg.hover).text_color(fg.text))
            .on_click((_e, cx) => {
              cx.stop_propagation();
              run("tab.close", { id: c.id });
            })
            .when(hovered, (el) => el.child(svg(ICON("close")).size(9))),
          ),
        )
        .child(
          h_flex()
            .flex_1()
            .min_w(0)
            .gap(6)
            .items_center()
            .justify_center()
            .child(programGraphic(lead?.program, 13, fg.muted))
            .when(!iconOnly, (el) =>
              el.child(
                div()
                  .min_w(0)
                  .truncate()
                  .when(c.active, (d) => d.font_medium())
                  .text_color(fg.text)
                  .child(title),
              ),
            )
            .when(Boolean(where) && where !== title && c.active && step >= 3, (el) =>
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
              el.child(div().text_size(10.5).text_color(fg.dim).child(`${c.panes}`)),
            ),
        );
    };

    return h_flex()
      .id("mac-tabbar")
      .relative()
      .size_full()
      .px(6)
      .gap(6)
      .items_center()
      .on_size_change((size, cx) => {
        const before = stepFor(unzoomed(this.width));
        this.width = size.width;
        if (stepFor(unzoomed(size.width)) !== before) cx.notify();
      })
      .when(!clear, (el) =>
        el
          .rounded(BAR_H / 2)
          .bg(g.strip)
          .border_1()
          .border_color(g.stripRing)
          .shadow_md()
          .children(glassLight(g, BAR_H / 2, BAR_H)),
      )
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
          .relative()
          .flex_none()
          .h(clear ? TAB_H : 26)
          .pl(clear ? 6 : 4)
          .pr(step >= 2 ? (clear ? 12 : 10) : clear ? 6 : 4)
          .gap(6)
          .items_center()
          .rounded_full()
          .cursor_pointer()
          .tooltip(`${step >= 2 ? "" : `${space.name} — `}Mission Control (우클릭: 스페이스 메뉴)`)
          // On a wallpaper the chip is its own glass pill.
          .when(clear, (el) =>
            el
              .bg(g.strip)
              .border_1()
              .border_color(g.stripRing)
              .shadow_sm()
              .children(glassLight(g, TAB_H / 2, TAB_H)),
          )
          .hover((s) => s.bg(clear ? g.raised : g.hover))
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
              .id("mac-space-icon")
              .w(18)
              .h(18)
              .rounded(6)
              .bg(meta.to)
              .flex()
              .items_center()
              .justify_center()
              .tooltip("아이콘과 색상 바꾸기")
              .hover((s) => s.opacity(0.8))
              .on_mouse_down("left", (e, cx) => {
                cx.stop_propagation();
                OPEN.spaceIcon(space.id, e);
              })
              .child(svg(spaceIcon(space, cx, this)).size(11).text_color("#ffffff")),
          )
          .when(step >= 2, (el) =>
            el.child(div().max_w(150).truncate().text_size(12.5).font_semibold().text_color(g.text).child(space.name)),
          )
          .when(Boolean(space.machine) && step >= 3, (el) =>
            el.child(div().text_size(11).text_color(t.accent).child(`@${space.machine}`)),
          )
          .when(Boolean(space.branch) && step >= 3, (el) =>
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
      .child(div().w(1).h(16).mx(clear ? 2 : 0).bg(on.sep))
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
            .px(9)
            .gap(4)
            .items_center()
            .rounded_full()
            .cursor_pointer()
            .tooltip("최소화한 탭 되살리기")
            .text_size(11.5)
            .text_color(on.muted)
            .bg(on.hover)
            .hover((s) => s.bg(on.press).text_color(on.text))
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
          .when(step >= 1, (el) =>
            el.child(
              tool("mac-new-agent", "chevron-down", "에이전트 · 워크트리 시작", () =>
                openOverlay({ mod: "new-menu", kind: "popup", width: 250, height: 512 }),
              ),
            ),
          )
          .when(Boolean(focPane) && step >= 2, (el) =>
            el
              .child(div().w(1).h(16).mx(3).bg(on.sep))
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
          .child(div().w(1).h(16).mx(3).bg(on.sep))
          .child(
            tool("mac-changes", "git", "Git 변경사항 패널", () => toggleSidePanel("changes"), side === "changes"),
          ),
      );
  }
}
