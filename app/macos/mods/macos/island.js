// The agent island in the middle of the menu bar, and the list it opens:
// every agent waiting for input, working or just done, grouped by state,
// in the island's black in both appearances (like a Dynamic Island).
import { div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, checking, closeOverlay, props, run, settings } from "herdr";
import { ICON, openRole } from "./helpers.js";
import { OPEN, popupAt } from "./menus.js";

export const ISLAND = {
  bg: "#0b0b0d",
  ring: "#ffffff1f",
  text: "#f5f5f7",
  dim: "#98989f",
  hover: "#ffffff14",
  sep: "#ffffff29",
  blue: "#0a84ff",
  red: "#ff453a",
  green: "#30d158",
};

// The states the island shows, most urgent first.
export const GROUPS = [
  { status: "blocked", label: "입력 필요", color: ISLAND.red },
  { status: "working", label: "작업 중", color: ISLAND.blue },
  { status: "done", label: "완료", color: ISLAND.green },
];
const RANK = { blocked: 0, working: 1, done: 2 };

// Time since an agent's state changed, short: 42초, 3분, 2시간.
export function since(ms) {
  if (!ms) return "";
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return `${s}초`;
  if (s < 3600) return `${Math.floor(s / 60)}분`;
  return `${Math.floor(s / 3600)}시간`;
}

// The agents the island counts, most urgent first; within a state, the one
// that changed last first.
export function activeAgents(all = agents()) {
  return all
    .filter((a) => a.status in RANK)
    .sort((a, b) => RANK[a.status] - RANK[b.status] || (b.seq ?? 0) - (a.seq ?? 0));
}

// An agent's program as a small app tile (as in the Dock).
export function programTile(a, size) {
  const p = a.program ?? {};
  const glyph = p.icon
    ? p.tint
      ? svg(p.icon).size(Math.round(size * 0.62)).text_color(p.color ?? "#ffffff")
      : image(p.icon).w(Math.round(size * 0.66)).h(Math.round(size * 0.66))
    : svg(ICON("terminal")).size(Math.round(size * 0.55)).text_color("#ffffff");
  return div()
    .flex_none()
    .size(size)
    .rounded(Math.round(size * 0.28))
    .bg(p.tile ?? "#2c2c2e")
    .flex()
    .items_center()
    .justify_center()
    .child(glyph);
}

// A state's mark: a spinner while working, else a dot.
export function stateMark(status, size = 13) {
  return status === "working"
    ? svg(ICON("spinner")).size(size).text_color(ISLAND.blue).spin(900)
    : div()
        .size(Math.round(size * 0.55))
        .flex_none()
        .rounded_full()
        .bg(status === "blocked" ? ISLAND.red : ISLAND.green);
}

// The list's size: a header, a label per state and a row per agent.
const W = 420;
const PAD = 8;
const HEAD_H = 34;
const LABEL_H = 24;
const ROW_H = 48;
const MAX_H = 520;
function listHeight(list) {
  const groups = GROUPS.filter((g) => list.some((a) => a.status === g.status)).length;
  const body = list.length ? groups * LABEL_H + list.length * ROW_H : 64;
  return Math.min(MAX_H, PAD * 2 + HEAD_H + body + 4);
}

// Opens the list centered under the island (`bounds`: the island's, in
// window pixels; the list's size grows with the UI zoom, `at` does not), or,
// with a Dock `edge`, beside the Dock's agents tile. Herdr keeps a popup
// inside the window.
export function openIslandList(bounds, edge) {
  const h = listHeight(activeAgents());
  const z = settings()?.zoom || 1;
  const at = !bounds
    ? "pointer"
    : edge
      ? popupAt(bounds, W, h, edge)
      : { x: Math.max(4, bounds.x + bounds.width / 2 - (W * z) / 2), y: bounds.y + bounds.height + 6 };
  openRole("island", { kind: "popup", width: W, height: h, at });
}

function closeSelf() {
  const ov = props()?.overlay;
  if (ov) closeOverlay(ov);
}

export default class AgentIslandList {
  init(_props, cx) {
    if (checking()) return;
    // Elapsed times tick while the list is open.
    cx.timer.every(1000, (cx) => cx.notify());
  }

  render() {
    const list = activeAgents();
    const count = (st) => list.filter((a) => a.status === st).length;
    const summary = GROUPS.filter((g) => count(g.status))
      .map((g) => `${g.label} ${count(g.status)}`)
      .join(" · ");

    const row = (a) => {
      const title = a.title?.trim() || a.program?.name || "에이전트";
      // An unnamed tab's name is its number: leave that out.
      const tabName = /^\d+$/.test(a.tab_name ?? "") ? "" : a.tab_name;
      const where = [a.space_name, a.pane_name || tabName].filter(Boolean).join(" › ");
      return h_flex()
        .id(`island-${a.address}`)
        .h(ROW_H)
        .flex_none()
        .px(8)
        .gap(10)
        .items_center()
        .rounded(14)
        .cursor_pointer()
        .when(a.focused, (el) => el.bg("#ffffff0d"))
        .hover((s) => s.bg(ISLAND.hover))
        .tooltip("이 에이전트로 이동")
        .on_click(() => {
          closeSelf();
          run("agent.focus", { terminal: a.address });
        })
        .child(programTile(a, 30))
        .child(
          v_flex()
            .flex_1()
            .min_w(0)
            .gap(1)
            .child(div().truncate().text_size(13).font_medium().child(title))
            .child(
              div()
                .truncate()
                .text_size(11.5)
                .text_color(ISLAND.dim)
                .child([a.program?.name, where].filter(Boolean).join(" · ")),
            ),
        )
        .child(
          h_flex()
            .flex_none()
            .gap(6)
            .items_center()
            .text_size(11.5)
            .text_color(ISLAND.dim)
            .child(since(a.since))
            .child(stateMark(a.status, 13)),
        );
    };

    const groups = GROUPS.flatMap((g) => {
      const of = list.filter((a) => a.status === g.status);
      if (!of.length) return [];
      return [
        h_flex()
          .h(LABEL_H)
          .flex_none()
          .px(10)
          .gap(6)
          .items_center()
          .text_size(11)
          .font_semibold()
          .text_color(g.color)
          .child(div().size(6).rounded_full().bg(g.color))
          .child(`${g.label} ${of.length}`),
        ...of.map(row),
      ];
    });

    return v_flex()
      .id("mac-island-list")
      .size_full()
      .p(PAD)
      .rounded(24)
      .bg(ISLAND.bg)
      .border_1()
      .border_color(ISLAND.ring)
      .shadow_lg()
      .text_color(ISLAND.text)
      .child(
        h_flex()
          .h(HEAD_H)
          .flex_none()
          .px(10)
          .gap(8)
          .items_center()
          .child(div().text_size(13).font_semibold().child("에이전트"))
          .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(ISLAND.dim).child(summary))
          .child(
            div()
              .id("island-notifications")
              .flex_none()
              .px(8)
              .h(22)
              .flex()
              .items_center()
              .rounded_full()
              .cursor_pointer()
              .text_size(11.5)
              .bg(ISLAND.hover)
              .hover((s) => s.bg("#ffffff26"))
              .tooltip("모든 에이전트 (알림 센터)")
              .on_click(() => {
                closeSelf();
                OPEN.notifications();
              })
              .child("모두 보기"),
          ),
      )
      .child(
        list.length
          ? v_flex().id("island-rows").flex_1().min_h(0).overflow_y_scrollbar().children(groups)
          : div()
              .flex_1()
              .flex()
              .items_center()
              .justify_center()
              .text_size(12.5)
              .text_color(ISLAND.dim)
              .child("진행 중인 에이전트가 없습니다"),
      );
  }
}
