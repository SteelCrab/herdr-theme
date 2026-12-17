import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import {
  spaces,
  agents,
  run,
  checking,
  setAgentOrder,
  openOverlay,
  layoutOptions,
} from "herdr";
import {
  SHELL,
  programGraphic,
  spaceTileMeta,
  activeSidePanel,
  toggleSidePanel,
} from "./helpers.js";

const URGENCY = { blocked: 0, done: 1, working: 2, idle: 3 };

function statusBadge(status) {
  if (!status || status === "idle") return null;
  if (status === "working") {
    return div()
      .absolute()
      .bottom(-2)
      .right(-2)
      .w(15)
      .h(15)
      .rounded_full()
      .bg(SHELL.dock)
      .border_1()
      .border_color("#3a2d42")
      .flex()
      .items_center()
      .justify_center()
      .child(svg("mods/linux/icons/spinner.svg").size(10).text_color(SHELL.orange).spin(900));
  }
  const color = status === "blocked" ? SHELL.red : SHELL.green;
  return div()
    .absolute()
    .bottom(-2)
    .right(-2)
    .w(11)
    .h(11)
    .rounded_full()
    .border_2()
    .border_color(SHELL.dock)
    .bg(color);
}

export default class Dock {
  init() {}

  render() {
    const allSpaces = spaces();
    const activeSpace = allSpaces.find((s) => s.active);
    const sidePanel = activeSidePanel();
    const floating = layoutOptions()?.dock_style === "floating";

    const sortedAgents = [...agents()].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      const ua = URGENCY[a.status] ?? 4;
      const ub = URGENCY[b.status] ?? 4;
      if (ua !== ub) return ua - ub;
      return b.seq - a.seq;
    });

    if (!checking()) {
      setAgentOrder(sortedAgents.map((a) => a.address));
    }

    const spaceItem = (s, idx) => {
      const meta = spaceTileMeta(s, idx);
      const badge = statusBadge(s.status);
      const dots = Math.min(3, Math.max(1, s.tabs?.length ?? 1));
      const tip = `${s.name}${s.machine ? ` (@${s.machine})` : ""}${s.branch ? ` · ${s.branch}` : ""} (${s.tabs?.length ?? 0} 탭)`;

      return h_flex()
        .id(`ub-space-${s.id}`)
        .w_full()
        .items_center()
        .justify_center()
        .relative()
        .cursor_pointer()
        .tooltip(tip)
        .on_click(() => run("space.select", { id: s.id }))
        .on_mouse_down("right", (_e, cx) => {
          cx.stop_propagation();
          openOverlay({
            mod: "menu",
            kind: "popup",
            width: 210,
            props: { tab: "space", target: { id: s.id } },
          });
        })
        .child(
          // Left running indicator (Ubuntu Dock signature orange bar / dots)
          v_flex()
            .absolute()
            .left(0)
            .gap(2)
            .items_center()
            .children(
              s.active
                ? [div().w(3).h(20).rounded_full().bg(SHELL.orange)]
                : Array.from({ length: dots }, () =>
                    div().w(3).h(3).rounded_full().bg("#8d8494"),
                  ),
            ),
        )
        .child(
          div()
            .relative()
            .w(42)
            .h(42)
            .rounded(11)
            .border_1()
            .border_color(s.active ? "#e95420aa" : "#ffffff14")
            .bg(s.active ? "#2f2133" : "#221a28")
            .hover((st) => st.bg("#35283d").border_color(s.active ? SHELL.orange : "#ffffff2b"))
            .flex()
            .items_center()
            .justify_center()
            .child(
              div()
                .w(26)
                .h(26)
                .rounded(8)
                .bg(meta.color)
                .flex()
                .items_center()
                .justify_center()
                .text_size(12.5)
                .font_bold()
                .text_color("#ffffff")
                .child(
                  s.machine
                    ? svg("mods/linux/icons/server.svg").size(14).text_color("#ffffff")
                    : meta.mark,
                ),
            )
            .when(Boolean(badge), (el) => el.child(badge)),
        );
    };

    const agentItem = (a) => {
      const badge = statusBadge(a.status);
      const tip = `${a.program?.name || "Agent"} — ${a.space_name} (${a.status})`;
      return h_flex()
        .id(`ub-agent-${a.address}`)
        .w_full()
        .items_center()
        .justify_center()
        .relative()
        .cursor_pointer()
        .tooltip(tip)
        .on_click(() => run("agent.focus", { terminal: a.address }))
        .when(a.focused, (el) =>
          el.child(div().absolute().left(0).w(3).h(14).rounded_full().bg(SHELL.orange)),
        )
        .child(
          div()
            .relative()
            .w(40)
            .h(40)
            .rounded(11)
            .border_1()
            .border_color(
              a.status === "blocked"
                ? "#f6615199"
                : a.focused
                  ? "#e9542088"
                  : "#ffffff12",
            )
            .bg(a.focused ? "#2e2233" : "#211927")
            .hover((st) => st.bg("#33273b"))
            .flex()
            .items_center()
            .justify_center()
            .child(programGraphic(a.program, 19, "#f5f3f4"))
            .when(Boolean(badge), (el) => el.child(badge)),
        );
    };

    const inner = v_flex()
      .id("ubuntu-dock")
      .size_full()
      .py(8)
      .px(4)
      .items_center()
      .justify_between()
      .bg(SHELL.dock)
      .when(!floating, (el) => el.border_r_1().border_color(SHELL.border))
      .when(floating, (el) => el.rounded(16).border_1().border_color("#46384d"))
      .child(
        v_flex()
          .flex_1()
          .min_h(0)
          .w_full()
          .gap(6)
          .items_center()
          .overflow_y_scrollbar()
          .children(allSpaces.map(spaceItem))
          .child(
            div()
              .id("ub-new-space")
              .w(38)
              .h(26)
              .rounded(8)
              .flex()
              .items_center()
              .justify_center()
              .cursor_pointer()
              .tooltip("새 스페이스 만들기 (Ctrl+Shift+N)")
              .text_color(SHELL.dim)
              .hover((s) => s.bg(SHELL.pillHover).text_color(SHELL.text))
              .on_click(() => run("space.new"))
              .child(svg("mods/linux/icons/plus.svg").size(13)),
          )
          .when(sortedAgents.length > 0, (el) =>
            el
              .child(div().w(28).h(1).my(2).bg(SHELL.border))
              .children(sortedAgents.map(agentItem)),
          ),
      )
      .child(
        // Bottom Pinned Ubuntu Launcher Tiles: Terminal/Agent+, Nautilus Files, 9-Dot App Grid
        v_flex()
          .flex_none()
          .w_full()
          .pt(7)
          .gap(6)
          .items_center()
          .border_t_1()
          .border_color(SHELL.border)
          .child(
            div()
              .id("ub-launch-term")
              .w(40)
              .h(40)
              .rounded(11)
              .border_1()
              .border_color("#ffffff16")
              .bg("#251e2b")
              .cursor_pointer()
              .tooltip("새 터미널 / 코딩 에이전트 실행 (우클릭: 즉시 셸 열기)")
              .flex()
              .items_center()
              .justify_center()
              .text_color(SHELL.text)
              .hover((s) => s.bg("#362b3e").border_color(SHELL.orange))
              .on_click(() =>
                openOverlay({ mod: "new-menu", kind: "popup", width: 250, height: 512 }),
              )
              .on_mouse_down("right", (_e, cx) => {
                cx.stop_propagation();
                run("tab.new", { space: activeSpace?.id });
              })
              .child(svg("mods/linux/icons/terminal.svg").size(18)),
          )
          .child(
            div()
              .id("ub-launch-files")
              .w(40)
              .h(40)
              .rounded(11)
              .border_1()
              .border_color(sidePanel === "files" ? SHELL.orange : "#ffffff16")
              .bg(sidePanel === "files" ? "#e9542030" : "#251e2b")
              .cursor_pointer()
              .tooltip("Nautilus 파일 탐색기 패널")
              .flex()
              .items_center()
              .justify_center()
              .text_color(sidePanel === "files" ? SHELL.orange : "#f3a07f")
              .hover((s) => s.bg("#362b3e").text_color("#ffffff"))
              .on_click(() => toggleSidePanel("files"))
              .child(svg("mods/linux/icons/folder.svg").size(18)),
          )
          .child(
            div()
              .id("ub-app-grid")
              .w(42)
              .h(42)
              .rounded(12)
              .bg(SHELL.pill)
              .cursor_pointer()
              .tooltip("Show Apps — 리눅스 도구 및 에이전트 런처")
              .flex()
              .items_center()
              .justify_center()
              .text_color(SHELL.text)
              .hover((s) => s.bg(SHELL.orange).text_color("#ffffff"))
              .on_click(() =>
                openOverlay({
                  mod: "linux",
                  kind: "dialog",
                  width: 640,
                  height: 440,
                  frame: "none",
                  props: { role: "apps" },
                }),
              )
              .child(svg("mods/linux/icons/grid.svg").size(18)),
          ),
      );

    return floating
      ? div().size_full().py(6).pl(6).pr(2).child(inner)
      : inner;
  }
}
