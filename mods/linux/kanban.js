import { div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import {
  spaces,
  agents,
  focused,
  knownAgents,
  theme,
  settings,
  props,
  run,
  shared,
  setShared,
  closeOverlay,
  checking,
} from "herdr";
import { programGraphic, statusColor } from "./helpers.js";

const KANBAN_KEY = "linux.kanban.v1";
const KNOWN_KEY = "new-menu.agents";

const COLUMNS = [
  { id: "todo", label: "할 일", en: "To Do", color: "#3584e4" },
  { id: "doing", label: "진행 중", en: "In Progress", color: "#e95420" },
  { id: "review", label: "검토", en: "Review", color: "#9141ac" },
  { id: "done", label: "완료", en: "Done", color: "#26a269" },
];

const PRIORITIES = [
  { id: "normal", label: "일반", color: "#3584e4" },
  { id: "high", label: "중요", color: "#e95420" },
  { id: "urgent", label: "긴급", color: "#e01b24" },
];

function readBoard() {
  const raw = shared(KANBAN_KEY);
  if (raw && typeof raw === "object" && Array.isArray(raw.cards)) {
    return raw;
  }
  return { cards: [] };
}

function writeBoard(cards) {
  if (checking()) return;
  setShared(KANBAN_KEY, { cards });
}

function uid() {
  return `kb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export default class KanbanBoard {
  init(_p, cx) {
    this.width = 420;
    this.scope = "all"; // "all" | "space"
    this.filterCol = "all"; // used in narrow drawer mode: "all" | col.id
    this.targetCol = "todo";
    this.priorityIdx = 0;
    this.editingId = null;
    this.agentIdx = 0;
    this.draft = "";
    this.inputFocused = false;

    const machine = spaces().find((s) => s.active)?.machine;
    const where = machine ?? "";
    this.known = (shared(KNOWN_KEY)?.[where] ?? []).filter((a) => a.installed);

    this.input = InputState.new({ placeholder: "새 작업 입력 후 Enter…" });
    this.input.on("change", (_e, cx) => {
      this.draft = this.input.value();
      cx.notify();
    });
    this.input.on("submit", (_e, cx) => {
      this.submitCard();
      cx.notify();
    });
    this.input.on("focus", (_e, cx) => {
      this.inputFocused = true;
      cx.notify();
    });
    this.input.on("blur", (_e, cx) => {
      this.inputFocused = false;
      cx.notify();
    });

    if (checking()) return;
    cx.spawn(async (cx) => {
      try {
        const list = await knownAgents({ on: machine });
        setShared(KNOWN_KEY, { ...(shared(KNOWN_KEY) || {}), [where]: list });
        this.known = list.filter((a) => a.installed);
        cx.notify();
      } catch {}
    });
  }

  selectedAgent() {
    if (!this.known || this.known.length === 0) return null;
    return this.known[this.agentIdx % this.known.length];
  }

  submitCard() {
    const text = (this.input.value() || this.draft || "").trim();
    if (!text) return;
    const board = readBoard();
    const activeSpace = spaces().find((s) => s.active);
    const prio = PRIORITIES[this.priorityIdx % PRIORITIES.length].id;

    if (this.editingId) {
      const next = board.cards.map((c) =>
        c.id === this.editingId ? { ...c, title: text, priority: prio } : c,
      );
      this.editingId = null;
      writeBoard(next);
    } else {
      const card = {
        id: uid(),
        title: text,
        col: this.targetCol,
        priority: prio,
        spaceId: activeSpace?.id || null,
        spaceName: activeSpace?.name || null,
        agentName: null,
        createdAt: Date.now(),
      };
      writeBoard([card, ...board.cards]);
    }
    this.draft = "";
    this.input.set_value("");
  }

  addSampleCards() {
    const activeSpace = spaces().find((s) => s.active);
    const spId = activeSpace?.id || null;
    const spName = activeSpace?.name || "~";
    const board = readBoard();
    const samples = [
      {
        id: uid(),
        title: "신규 기능 설계 및 요구사항 정리",
        col: "todo",
        priority: "high",
        spaceId: spId,
        spaceName: spName,
        agentName: null,
        createdAt: Date.now(),
      },
      {
        id: uid(),
        title: "코딩 에이전트와 테스트 자동화 실행",
        col: "doing",
        priority: "urgent",
        spaceId: spId,
        spaceName: spName,
        agentName: this.selectedAgent()?.name || null,
        createdAt: Date.now() - 60000,
      },
      {
        id: uid(),
        title: "Git 변경사항 코드 리뷰 및 PR 확인",
        col: "review",
        priority: "normal",
        spaceId: spId,
        spaceName: spName,
        agentName: null,
        createdAt: Date.now() - 120000,
      },
    ];
    writeBoard([...samples, ...board.cards]);
  }

  moveCard(cardId, delta) {
    const board = readBoard();
    const next = board.cards.map((c) => {
      if (c.id !== cardId) return c;
      const idx = COLUMNS.findIndex((col) => col.id === c.col);
      const nextIdx = Math.min(COLUMNS.length - 1, Math.max(0, (idx < 0 ? 0 : idx) + delta));
      return { ...c, col: COLUMNS[nextIdx].id };
    });
    writeBoard(next);
  }

  setCardCol(cardId, colId) {
    const board = readBoard();
    writeBoard(board.cards.map((c) => (c.id === cardId ? { ...c, col: colId } : c)));
  }

  deleteCard(cardId) {
    const board = readBoard();
    if (this.editingId === cardId) {
      this.editingId = null;
      this.draft = "";
      this.input.set_value("");
    }
    writeBoard(board.cards.filter((c) => c.id !== cardId));
  }

  clearDone() {
    const board = readBoard();
    writeBoard(board.cards.filter((c) => c.col !== "done"));
  }

  startEdit(card) {
    this.editingId = card.id;
    this.draft = card.title;
    const pIdx = PRIORITIES.findIndex((p) => p.id === card.priority);
    if (pIdx >= 0) this.priorityIdx = pIdx;
    this.input.set_value(card.title);
    this.input.focus();
  }

  launchAgentForCard(card) {
    const activeSpace = spaces().find((s) => s.active);
    const ag = this.selectedAgent();
    if (!ag) {
      run("tab.new", {
        space: activeSpace?.id,
        name: card.title.slice(0, 24),
      });
      return;
    }
    run("tab.new", {
      space: activeSpace?.id,
      name: card.title.slice(0, 24),
      argv: ag.run,
      task: card.title,
    });
    const board = readBoard();
    writeBoard(
      board.cards.map((c) =>
        c.id === card.id ? { ...c, col: "doing", agentName: ag.name } : c,
      ),
    );
  }

  importLiveAgent(a) {
    const board = readBoard();
    const title = `${a.program?.name || "Agent"}: ${a.space_name} (탭 ${a.tab_name})`;
    const card = {
      id: uid(),
      title,
      col: a.status === "done" ? "done" : a.status === "blocked" ? "review" : "doing",
      priority: a.status === "blocked" ? "urgent" : "high",
      spaceId: a.space,
      spaceName: a.space_name,
      agentName: a.program?.name || "Agent",
      agentAddress: a.address,
      createdAt: Date.now(),
    };
    writeBoard([card, ...board.cards]);
  }

  renderCard(t, card, showColBadge = false) {
    const colIdx = COLUMNS.findIndex((c) => c.id === card.col);
    const colMeta = COLUMNS[colIdx >= 0 ? colIdx : 0];
    const prioMeta = PRIORITIES.find((p) => p.id === card.priority) || PRIORITIES[0];
    const liveAgent = card.agentAddress
      ? agents().find((a) => a.address === card.agentAddress)
      : null;

    return v_flex()
      .id(`kb-card-${card.id}`)
      .w_full()
      .p(10)
      .gap(7)
      .rounded(10)
      .bg(t.background)
      .border_1()
      .border_color(this.editingId === card.id ? t.accent : t.border)
      .hover((s) => s.border_color(t.accent))
      .child(
        // Card top metadata row: priority + column badge + space name + delete
        h_flex()
          .w_full()
          .items_center()
          .justify_between()
          .gap(5)
          .child(
            h_flex()
              .gap(5)
              .items_center()
              .min_w(0)
              .child(
                div()
                  .px(6)
                  .h(17)
                  .rounded_full()
                  .bg(prioMeta.color + "24")
                  .text_size(10)
                  .font_bold()
                  .text_color(prioMeta.color)
                  .flex()
                  .items_center()
                  .child(prioMeta.label),
              )
              .when(showColBadge, (el) =>
                el.child(
                  div()
                    .px(6)
                    .h(17)
                    .rounded_full()
                    .bg(colMeta.color + "22")
                    .text_size(10)
                    .font_semibold()
                    .text_color(colMeta.color)
                    .flex()
                    .items_center()
                    .child(colMeta.label),
                ),
              )
              .when(Boolean(card.spaceName), (el) =>
                el.child(
                  div()
                    .max_w(90)
                    .truncate()
                    .text_size(10.5)
                    .text_color(t.dim)
                    .child(card.spaceName),
                ),
              ),
          )
          .child(
            h_flex()
              .gap(3)
              .items_center()
              .child(
                div()
                  .id(`kb-edit-${card.id}`)
                  .px(5)
                  .h(19)
                  .rounded(5)
                  .cursor_pointer()
                  .tooltip("제목 수정")
                  .text_size(10.5)
                  .text_color(t.dim)
                  .hover((s) => s.bg(t.hover).text_color(t.foreground))
                  .on_click(() => this.startEdit(card))
                  .child("수정"),
              )
              .child(
                div()
                  .id(`kb-del-${card.id}`)
                  .w(20)
                  .h(20)
                  .rounded(5)
                  .cursor_pointer()
                  .tooltip("카드 삭제")
                  .flex()
                  .items_center()
                  .justify_center()
                  .text_color(t.dim)
                  .hover((s) => s.bg("#e01b24").text_color("#ffffff"))
                  .on_click(() => this.deleteCard(card.id))
                  .child(svg("mods/linux/icons/trash.svg").size(11.5)),
              ),
          ),
      )
      .child(
        // Card Title
        div()
          .w_full()
          .text_size(12.6)
          .font_medium()
          .text_color(card.col === "done" ? t.dim : t.foreground)
          .child(card.title),
      )
      .child(
        // Card Footer: Move Left / Right, Run Agent, Linked Agent badge
        h_flex()
          .w_full()
          .pt(2)
          .items_center()
          .justify_between()
          .gap(6)
          .child(
            h_flex()
              .gap(4)
              .items_center()
              .child(
                div()
                  .id(`kb-prev-${card.id}`)
                  .w(22)
                  .h(22)
                  .rounded(6)
                  .bg(t.raised)
                  .cursor_pointer()
                  .tooltip("이전 단계로 이동")
                  .opacity(colIdx <= 0 ? 0.35 : 1)
                  .flex()
                  .items_center()
                  .justify_center()
                  .text_color(t.muted)
                  .when(colIdx > 0, (el) =>
                    el
                      .hover((s) => s.bg(t.hover).text_color(t.foreground))
                      .on_click(() => this.moveCard(card.id, -1)),
                  )
                  .child(svg("mods/linux/icons/arrow-left.svg").size(12)),
              )
              .child(
                div()
                  .id(`kb-next-${card.id}`)
                  .w(22)
                  .h(22)
                  .rounded(6)
                  .bg(t.raised)
                  .cursor_pointer()
                  .tooltip("다음 단계로 이동")
                  .opacity(colIdx >= COLUMNS.length - 1 ? 0.35 : 1)
                  .flex()
                  .items_center()
                  .justify_center()
                  .text_color(t.muted)
                  .when(colIdx < COLUMNS.length - 1, (el) =>
                    el
                      .hover((s) => s.bg(t.accent).text_color("#ffffff"))
                      .on_click(() => this.moveCard(card.id, 1)),
                  )
                  .child(svg("mods/linux/icons/arrow-right.svg").size(12)),
              ),
          )
          .child(
            h_flex()
              .gap(5)
              .items_center()
              .when(Boolean(liveAgent), (el) =>
                el.child(
                  h_flex()
                    .id(`kb-jump-${card.id}`)
                    .px(7)
                    .h(21)
                    .gap(4)
                    .items_center()
                    .rounded_full()
                    .bg(statusColor(liveAgent.status, t) + "24")
                    .cursor_pointer()
                    .tooltip("연결된 에이전트 터미널로 이동")
                    .text_size(10.5)
                    .font_semibold()
                    .text_color(statusColor(liveAgent.status, t))
                    .on_click(() => run("agent.focus", { terminal: liveAgent.address }))
                    .child(liveAgent.program?.name || "Agent")
                    .child(`· ${liveAgent.status}`),
                ),
              )
              .when(!liveAgent && Boolean(card.agentName), (el) =>
                el.child(
                  div()
                    .px(6)
                    .h(19)
                    .rounded_full()
                    .bg(t.raised)
                    .text_size(10)
                    .text_color(t.muted)
                    .flex()
                    .items_center()
                    .child(card.agentName),
                ),
              )
              .when(card.col !== "done", (el) =>
                el.child(
                  h_flex()
                    .id(`kb-run-${card.id}`)
                    .px(8)
                    .h(22)
                    .gap(4)
                    .items_center()
                    .rounded(6)
                    .bg(t.accent + "22")
                    .border_1()
                    .border_color(t.accent + "66")
                    .cursor_pointer()
                    .tooltip("선택된 코딩 에이전트로 새 탭에서 이 작업 실행")
                    .text_size(10.8)
                    .font_semibold()
                    .text_color(t.accent)
                    .hover((s) => s.bg(t.accent).text_color("#ffffff"))
                    .on_click(() => this.launchAgentForCard(card))
                    .child(svg("mods/linux/icons/play.svg").size(9.5))
                    .child("에이전트"),
                ),
              ),
          ),
      );
  }

  render() {
    const t = theme();
    const pr = props() ?? {};
    const ov = pr.overlay;
    const isDrawer = Boolean(pr.drawer);
    const activeSpace = spaces().find((s) => s.active);
    const focPane = focused()?.pane;
    const board = readBoard();
    const allAgents = agents();
    const chosenAgent = this.selectedAgent();

    const scopedCards =
      this.scope === "space" && activeSpace
        ? board.cards.filter((c) => !c.spaceId || c.spaceId === activeSpace.id)
        : board.cards;

    const isWide = this.width >= 620;
    const prioMeta = PRIORITIES[this.priorityIdx % PRIORITIES.length];
    const targetColMeta = COLUMNS.find((c) => c.id === this.targetCol) || COLUMNS[0];
    const doneCount = scopedCards.filter((c) => c.col === "done").length;

    const topBtn = (id, label, tip, onClick, active = false) =>
      h_flex()
        .id(id)
        .h(24)
        .px(8)
        .gap(4)
        .items_center()
        .rounded(7)
        .cursor_pointer()
        .tooltip(tip)
        .bg(active ? t.accent : t.raised)
        .border_1()
        .border_color(active ? t.accent : t.border)
        .text_size(11)
        .font_medium()
        .text_color(active ? "#ffffff" : t.muted)
        .hover((s) => s.bg(active ? t.accent : t.hover).text_color(active ? "#ffffff" : t.foreground))
        .on_click(onClick)
        .child(label);

    return v_flex()
      .id("ubuntu-kanban-root")
      .on_size_change((sz, cx) => {
        const z = Number(settings()?.zoom) || 1;
        const w = Math.round(sz.width / z);
        if (Math.abs(this.width - w) >= 8) {
          this.width = w;
          cx.notify();
        }
      })
      .size_full()
      .min_h(0)
      .p(12)
      .gap(10)
      .bg(isDrawer ? t.surface : t.popover)
      .text_color(t.foreground)
      .text_size(12)
      .child(
        // Top Header Bar
        h_flex()
          .w_full()
          .items_center()
          .justify_between()
          .gap(6)
          .child(
            h_flex()
              .gap(7)
              .items_center()
              .min_w(0)
              .child(svg("mods/linux/icons/kanban.svg").size(16).text_color(t.accent))
              .child(div().text_size(13.5).font_bold().truncate().child("칸반 보드"))
              .child(
                div()
                  .px(6)
                  .h(18)
                  .rounded_full()
                  .bg(t.raised)
                  .text_size(10.5)
                  .text_color(t.dim)
                  .flex()
                  .items_center()
                  .child(`${scopedCards.length}`),
              ),
          )
          .child(
            h_flex()
              .gap(4)
              .items_center()
              .child(
                topBtn(
                  "kb-scope-btn",
                  this.scope === "space" && activeSpace ? activeSpace.name : "전체",
                  "클릭: 현재 스페이스 전용 ↔ 전체 보드 전환",
                  (_e, cx) => {
                    this.scope = this.scope === "all" ? "space" : "all";
                    cx.notify();
                  },
                  this.scope === "space",
                ),
              )
              .when(Boolean(chosenAgent), (el) =>
                el.child(
                  topBtn(
                    "kb-agent-cycle",
                    `▶ ${chosenAgent.name}`,
                    "클릭: 카드에서 실행할 코딩 에이전트 변경",
                    (_e, cx) => {
                      this.agentIdx = (this.agentIdx + 1) % Math.max(1, this.known.length);
                      cx.notify();
                    },
                  ),
                ),
              )
              .when(isDrawer || Boolean(ov), (el) =>
                el.child(
                  topBtn(
                    "kb-open-full-tab",
                    "탭으로 크게",
                    "전체 화면 4열 칸반 보드 탭으로 열기",
                    () => {
                      if (ov) closeOverlay(ov);
                      run("tab.new", {
                        space: activeSpace?.id,
                        name: "Kanban Board",
                        mod: "linux",
                        props: { role: "kanban" },
                      });
                    },
                  ),
                ),
              )
              .when(isDrawer && Boolean(focPane), (el) =>
                el.child(
                  topBtn(
                    "kb-open-split",
                    "분할",
                    "터미널 옆 분할 창으로 칸반 열기",
                    () =>
                      run("pane.split", {
                        direction: "right",
                        pane: focPane,
                        mod: "linux",
                        props: { role: "kanban" },
                      }),
                  ),
                ),
              )
              .when(doneCount > 0, (el) =>
                el.child(
                  topBtn("kb-clear-done", "완료 정리", "완료된 카드 일괄 비우기", () =>
                    this.clearDone(),
                  ),
                ),
              )
              .when(isDrawer || Boolean(ov), (el) =>
                el.child(
                  div()
                    .id("kb-close")
                    .w(24)
                    .h(24)
                    .rounded_full()
                    .bg(t.raised)
                    .cursor_pointer()
                    .tooltip("닫기")
                    .flex()
                    .items_center()
                    .justify_center()
                    .text_color(t.muted)
                    .hover((s) => s.bg(t.accent).text_color("#ffffff"))
                    .on_click(() => {
                      if (ov) closeOverlay(ov);
                      else run("layout.hide", { id: "panel" });
                    })
                    .child(svg("mods/linux/icons/close.svg").size(12)),
                ),
              ),
          ),
      )
      .child(
        // Task Composer Row
        v_flex()
          .w_full()
          .gap(6)
          .p(8)
          .rounded(11)
          .bg(t.raised)
          .border_1()
          .border_color(t.border)
          .child(
            h_flex()
              .w_full()
              .gap(6)
              .items_center()
              .child(
                Input.new(this.input)
                  .flex_1()
                  .h(32)
                  .px(10)
                  .rounded(8)
                  .border_1()
                  .border_color(this.inputFocused ? t.accent : t.input)
                  .bg(t.background)
                  .text_size(12.3)
                  .text_color(t.foreground),
              )
              .child(
                h_flex()
                  .id("kb-submit-btn")
                  .h(32)
                  .px(12)
                  .rounded(8)
                  .bg(t.accent)
                  .cursor_pointer()
                  .items_center()
                  .justify_center()
                  .text_size(12)
                  .font_semibold()
                  .text_color("#ffffff")
                  .hover((s) => s.opacity(0.9))
                  .on_click((_e, cx) => {
                    this.submitCard();
                    cx.notify();
                  })
                  .child(this.editingId ? "저장" : "+ 추가"),
              ),
          )
          .child(
            h_flex()
              .w_full()
              .items_center()
              .justify_between()
              .text_size(11)
              .child(
                h_flex()
                  .gap(6)
                  .items_center()
                  .child(
                    h_flex()
                      .id("kb-prio-cycle")
                      .px(7)
                      .h(21)
                      .rounded_full()
                      .bg(prioMeta.color + "24")
                      .cursor_pointer()
                      .tooltip("클릭: 우선순위 변경 (일반/중요/긴급)")
                      .items_center()
                      .font_semibold()
                      .text_color(prioMeta.color)
                      .on_click((_e, cx) => {
                        this.priorityIdx = (this.priorityIdx + 1) % PRIORITIES.length;
                        cx.notify();
                      })
                      .child(`우선순위: ${prioMeta.label}`),
                  )
                  .when(!this.editingId, (el) =>
                    el.child(
                      h_flex()
                        .id("kb-col-cycle")
                        .px(7)
                        .h(21)
                        .rounded_full()
                        .bg(targetColMeta.color + "22")
                        .cursor_pointer()
                        .tooltip("클릭: 추가할 대상 컬럼 변경")
                        .items_center()
                        .font_semibold()
                        .text_color(targetColMeta.color)
                        .on_click((_e, cx) => {
                          const i = COLUMNS.findIndex((c) => c.id === this.targetCol);
                          this.targetCol = COLUMNS[(i + 1) % COLUMNS.length].id;
                          cx.notify();
                        })
                        .child(`컬럼: ${targetColMeta.label}`),
                    ),
                  ),
              )
              .when(Boolean(this.editingId), (el) =>
                el.child(
                  div()
                    .id("kb-cancel-edit")
                    .px(6)
                    .cursor_pointer()
                    .text_color(t.dim)
                    .hover((s) => s.text_color(t.foreground))
                    .on_click((_e, cx) => {
                      this.editingId = null;
                      this.draft = "";
                      this.input.set_value("");
                      cx.notify();
                    })
                    .child("수정 취소"),
                ),
              )
              .when(!this.editingId && scopedCards.length === 0, (el) =>
                el.child(
                  div()
                    .id("kb-seed-sample")
                    .px(7)
                    .h(21)
                    .rounded(6)
                    .bg(t.surface)
                    .cursor_pointer()
                    .flex()
                    .items_center()
                    .text_color(t.muted)
                    .hover((s) => s.text_color(t.accent))
                    .on_click(() => this.addSampleCards())
                    .child("+ 예시 카드 채우기"),
                ),
              ),
          ),
      )
      .when(allAgents.length > 0, (el) =>
        el.child(
          // Live Coding Agents Quick Sync Strip
          h_flex()
            .w_full()
            .px(8)
            .py(5)
            .gap(6)
            .items_center()
            .rounded(9)
            .bg(t.surface)
            .border_1()
            .border_color(t.border)
            .overflow_x_scroll()
            .child(
              div()
                .flex_none()
                .text_size(10.8)
                .font_semibold()
                .text_color(t.dim)
                .child("실행 중 에이전트:"),
            )
            .children(
              allAgents.map((a) =>
                h_flex()
                  .id(`kb-live-ag-${a.address}`)
                  .flex_none()
                  .h(22)
                  .px(7)
                  .gap(5)
                  .items_center()
                  .rounded_full()
                  .bg(t.raised)
                  .border_1()
                  .border_color(t.border)
                  .cursor_pointer()
                  .tooltip("클릭: 에이전트로 이동 · 우클릭: 칸반 카드로 등록")
                  .hover((s) => s.border_color(t.accent))
                  .on_click(() => run("agent.focus", { terminal: a.address }))
                  .on_mouse_down("right", (_e, cx) => {
                    cx.stop_propagation();
                    this.importLiveAgent(a);
                  })
                  .child(programGraphic(a.program, 12, t.foreground))
                  .child(
                    div()
                      .text_size(10.8)
                      .text_color(t.foreground)
                      .child(a.program?.name || "Agent"),
                  )
                  .child(
                    div()
                      .w(6)
                      .h(6)
                      .rounded_full()
                      .bg(statusColor(a.status, t)),
                  ),
              ),
            ),
        ),
      )
      .child(
        // MAIN BOARD AREA: 4 Side-by-Side Columns when wide, Filter Strip + List when compact
        isWide
          ? h_flex()
              .flex_1()
              .min_h(0)
              .w_full()
              .gap(10)
              .children(
                COLUMNS.map((col) => {
                  const colCards = scopedCards.filter((c) => c.col === col.id);
                  return v_flex()
                    .flex_1()
                    .min_w(160)
                    .h_full()
                    .min_h(0)
                    .p(9)
                    .gap(8)
                    .rounded(12)
                    .bg(t.surface)
                    .border_1()
                    .border_color(t.border)
                    .child(
                      h_flex()
                        .w_full()
                        .items_center()
                        .justify_between()
                        .child(
                          h_flex()
                            .gap(6)
                            .items_center()
                            .child(div().w(8).h(8).rounded_full().bg(col.color))
                            .child(div().font_bold().text_size(12.5).child(col.label))
                            .child(
                              div()
                                .px(6)
                                .h(17)
                                .rounded_full()
                                .bg(t.raised)
                                .text_size(10.5)
                                .text_color(t.dim)
                                .flex()
                                .items_center()
                                .child(`${colCards.length}`),
                            ),
                        )
                        .child(
                          div()
                            .id(`kb-col-target-${col.id}`)
                            .w(20)
                            .h(20)
                            .rounded(5)
                            .cursor_pointer()
                            .tooltip(`${col.label} 컬럼에 새 카드 작성`)
                            .flex()
                            .items_center()
                            .justify_center()
                            .text_color(t.dim)
                            .hover((s) => s.bg(t.hover).text_color(t.accent))
                            .on_click((_e, cx) => {
                              this.targetCol = col.id;
                              this.input.focus();
                              cx.notify();
                            })
                            .child(svg("mods/linux/icons/plus.svg").size(12)),
                        ),
                    )
                    .child(
                      v_flex()
                        .flex_1()
                        .min_h(0)
                        .w_full()
                        .gap(7)
                        .overflow_y_scrollbar()
                        .when(colCards.length === 0, (el) =>
                          el.child(
                            div()
                              .py(18)
                              .w_full()
                              .flex()
                              .justify_center()
                              .text_size(11)
                              .text_color(t.dim)
                              .child("비어 있음"),
                          ),
                        )
                        .children(colCards.map((c) => this.renderCard(t, c, false))),
                    );
                }),
              )
          : v_flex()
              .flex_1()
              .min_h(0)
              .w_full()
              .gap(8)
              .child(
                // Compact Drawer Column Filter Tabs
                h_flex()
                  .w_full()
                  .p(3)
                  .gap(3)
                  .rounded(9)
                  .bg(t.raised)
                  .border_1()
                  .border_color(t.border)
                  .children(
                    [{ id: "all", label: "전체", color: t.accent }, ...COLUMNS].map((col) => {
                      const count =
                        col.id === "all"
                          ? scopedCards.length
                          : scopedCards.filter((c) => c.col === col.id).length;
                      const active = this.filterCol === col.id;
                      return h_flex()
                        .id(`kb-filt-${col.id}`)
                        .flex_1()
                        .h(25)
                        .gap(4)
                        .items_center()
                        .justify_center()
                        .rounded(6)
                        .cursor_pointer()
                        .bg(active ? t.background : "#00000000")
                        .border_1()
                        .border_color(active ? col.color : "#00000000")
                        .text_size(11)
                        .font_semibold()
                        .text_color(active ? t.foreground : t.muted)
                        .hover((s) => s.text_color(t.foreground))
                        .on_click((_e, cx) => {
                          this.filterCol = col.id;
                          if (col.id !== "all") this.targetCol = col.id;
                          cx.notify();
                        })
                        .child(col.label)
                        .child(
                          div()
                            .text_size(10)
                            .text_color(active ? col.color : t.dim)
                            .child(`${count}`),
                        );
                    }),
                  ),
              )
              .child(
                v_flex()
                  .flex_1()
                  .min_h(0)
                  .w_full()
                  .gap(7)
                  .overflow_y_scrollbar()
                  .when(
                    scopedCards.filter((c) => this.filterCol === "all" || c.col === this.filterCol)
                      .length === 0,
                    (el) =>
                      el.child(
                        v_flex()
                          .py(28)
                          .w_full()
                          .items_center()
                          .gap(6)
                          .text_color(t.dim)
                          .child(svg("mods/linux/icons/kanban.svg").size(24).text_color(t.dim))
                          .child(div().text_size(12).child("등록된 작업 카드가 없습니다"))
                          .child(
                            div()
                              .text_size(11)
                              .child("상단 입력창에서 작업을 추가하거나 예시 카드를 채워보세요"),
                          ),
                      ),
                  )
                  .children(
                    scopedCards
                      .filter((c) => this.filterCol === "all" || c.col === this.filterCol)
                      .map((c) => this.renderCard(t, c, this.filterCol === "all")),
                  ),
              ),
      );
  }
}
