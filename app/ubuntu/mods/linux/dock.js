import { div, svg, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import {
  spaces,
  panes,
  agents,
  machines,
  focused,
  run,
  theme,
  settings,
  checking,
  setAgentOrder,
  openOverlay,
  layoutOptions,
} from "herdr";
import {
  RAIL_WIDTH,
  EXPANDED_WIDTH,
  WIDE_WIDTH,
  EXPAND_THRESHOLD,
  shellPalette,
  programGraphic,
  leadPane,
  tabLabel,
  spaceTileMeta,
  activeSidePanel,
  toggleSidePanel,
  toggleSidebarExpand,
  setSidebarWidth,
  sidebarWidth,
  statusColor,
} from "./helpers.js";
import {
  loadSshConfigHosts,
  loadCoreMachines,
  readSshBookmarks,
  openSshSession,
  selectOrOpenMachine,
  runInteractiveMachineCmd,
} from "./ssh-utils.js";

const URGENCY = { blocked: 0, done: 1, working: 2, idle: 3 };

function statusBadge(S, status) {
  if (!status || status === "idle") return null;
  if (status === "working") {
    return div()
      .absolute()
      .bottom(-2)
      .right(-2)
      .w(15)
      .h(15)
      .rounded_full()
      .bg(S.dock)
      .border_1()
      .border_color(S.border)
      .flex()
      .items_center()
      .justify_center()
      .child(svg("mods/linux/icons/spinner.svg").size(10).text_color(S.orange).spin(900));
  }
  const color = status === "blocked" ? S.red : S.green;
  return div()
    .absolute()
    .bottom(-2)
    .right(-2)
    .w(11)
    .h(11)
    .rounded_full()
    .border_2()
    .border_color(S.dock)
    .bg(color);
}

const STATUS_KO = {
  working: "작업중",
  blocked: "입력 대기",
  done: "완료",
  idle: "대기",
};

export default class Dock {
  init(_p, cx) {
    this.measuredW = null;
    this.sshHosts = [];
    this.coreMachines = [];
    this.sshFolded = false;

    if (checking()) return;
    this.refreshRemote(cx);
  }

  refreshRemote(cx) {
    if (checking()) return;
    cx.spawn(async (cx) => {
      const [hosts, core] = await Promise.all([
        loadSshConfigHosts(),
        loadCoreMachines(),
      ]);
      this.sshHosts = hosts;
      this.coreMachines = core;
      cx.notify();
    });
  }

  onResize(size, cx) {
    const z = Number(settings()?.zoom) || 1;
    const w = Math.round(size.width / z);
    if (this.measuredW === null || Math.abs(this.measuredW - w) >= 2) {
      this.measuredW = w;
      cx.notify();
    }
  }

  mergedRemoteMachines(allSpaces) {
    const byName = new Map();
    for (const m of machines()) {
      if (!m.name) continue;
      byName.set(m.name, {
        name: m.name,
        layout: m.layout,
        target: null,
        spacesCount: allSpaces.filter((s) => s.machine === m.name).length,
      });
    }
    for (const cm of this.coreMachines || []) {
      if (!cm.name) continue;
      const cur = byName.get(cm.name) || {
        name: cm.name,
        layout: "ready",
        spacesCount: allSpaces.filter((s) => s.machine === cm.name).length,
      };
      cur.target = cm.target || cm.host || null;
      byName.set(cm.name, cur);
    }
    for (const s of allSpaces) {
      if (!s.machine || byName.has(s.machine)) continue;
      byName.set(s.machine, {
        name: s.machine,
        layout: "ready",
        target: null,
        spacesCount: allSpaces.filter((x) => x.machine === s.machine).length,
      });
    }
    return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  openSshDialog() {
    openOverlay({
      mod: "linux",
      kind: "dialog",
      width: 590,
      height: 510,
      frame: "none",
      props: { role: "ssh" },
    });
  }

  renderExpanded(S, t, allSpaces, activeSpace, sortedAgents, sidePanel, curWidth, floating) {
    const allPanes = panes();
    const focPane = focused()?.pane;
    const isWide = curWidth >= WIDE_WIDTH - 12;
    const activeMachine = activeSpace?.machine ?? null;
    const localCount = allSpaces.filter((s) => !s.machine).length;
    const remoteMachines = this.mergedRemoteMachines(allSpaces);
    const bookmarks = readSshBookmarks();
    const sshEntries = [
      ...bookmarks.map((b) => ({
        key: `bm-${b.id}`,
        label: b.label,
        sub: b.spec,
        spec: b.spec,
        isBookmark: true,
      })),
      ...(this.sshHosts || []).slice(0, 10).map((h) => ({
        key: `cfg-${h.alias}`,
        label: h.alias,
        sub: [h.user, h.hostname].filter(Boolean).join("@") || "ssh config",
        spec: h.alias,
        isBookmark: false,
      })),
    ];

    const spaceRow = (s, idx) => {
      const meta = spaceTileMeta(s, idx);
      const visibleTabs = (s.tabs ?? []).filter((c) => !c.settled);

      return v_flex()
        .gap(3)
        .w_full()
        .child(
          h_flex()
            .id(`sb-exp-space-${s.id}`)
            .w_full()
            .h(38)
            .px(8)
            .gap(8)
            .items_center()
            .rounded(10)
            .cursor_pointer()
            .bg(s.active ? S.tileActive : "#00000000")
            .border_1()
            .border_color(s.active ? S.accent : "#00000000")
            .hover((st) => st.bg(s.active ? S.tileActive : S.tileHover))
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
              div()
                .w(24)
                .h(24)
                .flex_none()
                .rounded(7)
                .bg(meta.color)
                .flex()
                .items_center()
                .justify_center()
                .text_size(11.5)
                .font_bold()
                .text_color("#ffffff")
                .child(
                  s.machine
                    ? svg("mods/linux/icons/server.svg").size(13).text_color("#ffffff")
                    : meta.mark,
                ),
            )
            .child(
              v_flex()
                .flex_1()
                .min_w(0)
                .child(
                  h_flex()
                    .gap(5)
                    .items_center()
                    .child(
                      div()
                        .flex_1()
                        .min_w(0)
                        .truncate()
                        .text_size(12.3)
                        .font_semibold()
                        .text_color(s.active ? S.text : S.muted)
                        .child(s.name),
                    )
                    .when(Boolean(s.machine), (el) =>
                      el.child(
                        div()
                          .px(4)
                          .rounded(4)
                          .bg("#3584e426")
                          .text_size(10)
                          .text_color("#3584e4")
                          .child(`@${s.machine}`),
                      ),
                    ),
                )
                .when(Boolean(s.branch), (el) =>
                  el.child(
                    h_flex()
                      .gap(3)
                      .items_center()
                      .text_size(10.5)
                      .text_color(S.dim)
                      .child(svg("mods/linux/icons/git.svg").size(10).text_color(S.accent))
                      .child(div().truncate().child(s.branch)),
                  ),
                ),
            )
            .when(s.status === "working", (el) =>
              el.child(
                svg("mods/linux/icons/spinner.svg")
                  .size(11)
                  .flex_none()
                  .text_color(S.orange)
                  .spin(900),
              ),
            )
            .when(s.status === "blocked" || s.status === "done", (el) =>
              el.child(
                div()
                  .w(7)
                  .h(7)
                  .flex_none()
                  .rounded_full()
                  .bg(statusColor(s.status, t)),
              ),
            )
            .child(
              div()
                .px(6)
                .h(18)
                .flex_none()
                .rounded_full()
                .bg(S.pill)
                .text_size(10.5)
                .text_color(S.dim)
                .flex()
                .items_center()
                .child(`${s.tabs?.length ?? 0}`),
            ),
        )
        .when(s.active && visibleTabs.length > 0, (el) =>
          el.child(
            v_flex()
              .pl(18)
              .pr(4)
              .gap(2)
              .children(
                visibleTabs.map((c) => {
                  const lead = leadPane(allPanes, c.id);
                  return h_flex()
                    .id(`sb-exp-tab-${c.id}`)
                    .h(26)
                    .px(8)
                    .gap(7)
                    .items_center()
                    .rounded(7)
                    .cursor_pointer()
                    .bg(c.active ? S.pill : "#00000000")
                    .hover((st) => st.bg(S.pillHover))
                    .on_click(() => run("tab.select", { id: c.id }))
                    .child(programGraphic(lead?.program, 13, c.active ? S.text : S.dim))
                    .child(
                      div()
                        .flex_1()
                        .min_w(0)
                        .truncate()
                        .text_size(11.5)
                        .text_color(c.active ? S.text : S.muted)
                        .child(tabLabel(c, lead)),
                    )
                    .when(c.status === "working", (b) =>
                      b.child(
                        svg("mods/linux/icons/spinner.svg")
                          .size(10)
                          .text_color(S.orange)
                          .spin(900),
                      ),
                    );
                }),
              ),
          ),
        );
    };

    const agentRow = (a) => {
      const stColor = statusColor(a.status, t);
      return h_flex()
        .id(`sb-exp-agent-${a.address}`)
        .w_full()
        .p(7)
        .gap(8)
        .items_center()
        .rounded(10)
        .cursor_pointer()
        .bg(a.focused ? S.tileActive : S.tile)
        .border_1()
        .border_color(
          a.status === "blocked" ? S.red : a.focused ? S.accent : S.tileBorder,
        )
        .hover((st) => st.bg(S.tileHover))
        .on_click(() => run("agent.focus", { terminal: a.address }))
        .child(programGraphic(a.program, 17, S.text))
        .child(
          v_flex()
            .flex_1()
            .min_w(0)
            .child(
              div()
                .truncate()
                .text_size(12)
                .font_semibold()
                .text_color(S.text)
                .child(a.program?.name || "Agent"),
            )
            .child(
              div()
                .truncate()
                .text_size(10.5)
                .text_color(S.dim)
                .child(`${a.space_name} · 탭 ${a.tab_name}`),
            ),
        )
        .child(
          h_flex()
            .px(6)
            .h(18)
            .gap(4)
            .flex_none()
            .items_center()
            .rounded_full()
            .bg(stColor + "24")
            .text_size(10.2)
            .font_semibold()
            .text_color(stColor)
            .when(a.status === "working", (el) =>
              el.child(svg("mods/linux/icons/spinner.svg").size(9.5).spin(900)),
            )
            .child(STATUS_KO[a.status] || a.status),
        );
    };

    const machineRow = (m) => {
      const isLocal = !m;
      const name = isLocal ? null : m.name;
      const isCur = activeMachine === name;
      const dotColor = isLocal
        ? S.green
        : m.layout === "ready"
          ? S.green
          : m.layout === "loading"
            ? S.yellow
            : S.red;
      const count = isLocal ? localCount : m.spacesCount;

      return h_flex()
        .id(isLocal ? "sb-mach-local" : `sb-mach-${m.name}`)
        .w_full()
        .h(32)
        .px(8)
        .gap(7)
        .items_center()
        .rounded(8)
        .cursor_pointer()
        .bg(isCur ? S.tileActive : S.tile)
        .border_1()
        .border_color(isCur ? S.accent : S.tileBorder)
        .hover((st) => st.bg(S.tileHover))
        .on_click(() => selectOrOpenMachine(name))
        .child(
          svg(`mods/linux/icons/${isLocal ? "monitor" : "server"}.svg`)
            .size(13.5)
            .text_color(isCur ? S.accent : S.muted),
        )
        .child(
          div()
            .flex_1()
            .min_w(0)
            .truncate()
            .text_size(11.8)
            .font_medium()
            .text_color(S.text)
            .child(isLocal ? "이 컴퓨터" : m.name),
        )
        .child(div().w(6).h(6).flex_none().rounded_full().bg(dotColor))
        .when(!isLocal && m.layout === "unavailable", (el) =>
          el.child(
            div()
              .id(`sb-mach-login-${m.name}`)
              .px(5)
              .h(18)
              .rounded(4)
              .bg(S.red + "26")
              .text_size(9.8)
              .font_semibold()
              .text_color(S.red)
              .flex()
              .items_center()
              .tooltip(`터미널에서 hc machine login ${m.name} 실행`)
              .on_click((_e, cx) => {
                cx.stop_propagation();
                runInteractiveMachineCmd("login", m.name);
              })
              .child("로그인"),
          ),
        )
        .child(
          div()
            .id(isLocal ? "sb-mach-plus-local" : `sb-mach-plus-${m.name}`)
            .w(19)
            .h(19)
            .rounded(5)
            .cursor_pointer()
            .tooltip(isLocal ? "이 컴퓨터에 새 스페이스" : `${m.name}에 새 원격 스페이스`)
            .flex()
            .items_center()
            .justify_center()
            .text_color(S.dim)
            .hover((st) => st.bg(S.accent).text_color("#ffffff"))
            .on_click((_e, cx) => {
              cx.stop_propagation();
              run("space.new", { machine: name ?? "" });
            })
            .child(svg("mods/linux/icons/plus.svg").size(10.5)),
        )
        .when(count > 0, (el) =>
          el.child(
            div()
              .text_size(10)
              .text_color(S.dim)
              .child(`${count}`),
          ),
        );
    };

    const sshRow = (entry) =>
      h_flex()
        .id(`sb-ssh-${entry.key}`)
        .w_full()
        .h(30)
        .px(8)
        .gap(7)
        .items_center()
        .rounded(8)
        .cursor_pointer()
        .tooltip(`클릭: 새 탭으로 ssh ${entry.spec} 접속`)
        .hover((st) => st.bg(S.tileHover))
        .on_click(() => openSshSession(entry.spec, "tab", `SSH: ${entry.label}`))
        .child(
          svg(`mods/linux/icons/${entry.isBookmark ? "ssh" : "terminal"}.svg`)
            .size(13)
            .text_color(entry.isBookmark ? S.accent : S.muted),
        )
        .child(
          div()
            .flex_1()
            .min_w(0)
            .truncate()
            .text_size(11.6)
            .font_medium()
            .text_color(S.text)
            .child(entry.label),
        )
        .child(
          div()
            .max_w(86)
            .truncate()
            .text_size(10)
            .text_color(S.dim)
            .child(entry.sub),
        )
        .when(Boolean(focPane), (el) =>
          el.child(
            div()
              .id(`sb-ssh-sp-${entry.key}`)
              .w(19)
              .h(19)
              .rounded(5)
              .cursor_pointer()
              .tooltip("우측 분할 창으로 SSH 접속")
              .flex()
              .items_center()
              .justify_center()
              .text_color(S.dim)
              .hover((st) => st.bg(S.accent).text_color("#ffffff"))
              .on_click((_e, cx) => {
                cx.stop_propagation();
                openSshSession(entry.spec, "split", `SSH: ${entry.label}`);
              })
              .child(svg("mods/linux/icons/split-right.svg").size(11)),
          ),
        );

    const footBtn = (id, icon, label, active, onClick) =>
      h_flex()
        .id(id)
        .flex_1()
        .h(30)
        .px(6)
        .gap(5)
        .items_center()
        .justify_center()
        .rounded(8)
        .cursor_pointer()
        .bg(active ? S.accent : S.pill)
        .border_1()
        .border_color(active ? S.accent : S.border)
        .text_size(11.2)
        .font_medium()
        .text_color(active ? "#ffffff" : S.text)
        .hover((st) => st.bg(active ? S.accent : S.pillHover))
        .on_click(onClick)
        .child(
          svg(`mods/linux/icons/${icon}.svg`)
            .size(13)
            .text_color(active ? "#ffffff" : S.muted),
        )
        .child(div().truncate().child(label));

    const inner = v_flex()
      .id("ubuntu-dock")
      .on_size_change((sz, cx) => this.onResize(sz, cx))
      .size_full()
      .p(8)
      .gap(8)
      .bg(S.dock)
      .when(!floating, (el) => el.border_r_1().border_color(S.border))
      .when(floating, (el) => el.rounded(16).border_1().border_color(S.border))
      .child(
        // Top Sidebar Header
        h_flex()
          .w_full()
          .px(4)
          .h(28)
          .items_center()
          .justify_between()
          .child(
            h_flex()
              .gap(6)
              .items_center()
              .child(image("mods/linux/icons/ubuntu.svg").w(15).h(15))
              .child(
                div()
                  .text_size(12.5)
                  .font_bold()
                  .text_color(S.text)
                  .child("Ubuntu 패널"),
              ),
          )
          .child(
            h_flex()
              .gap(4)
              .items_center()
              .child(
                div()
                  .id("sb-wide-toggle")
                  .px(7)
                  .h(22)
                  .rounded(6)
                  .bg(S.pill)
                  .cursor_pointer()
                  .tooltip(isWide ? "표준 너비 (264px)" : "더 넓게 확대 (328px)")
                  .flex()
                  .items_center()
                  .text_size(10.5)
                  .text_color(S.muted)
                  .hover((st) => st.bg(S.pillHover).text_color(S.text))
                  .on_click(() =>
                    setSidebarWidth(isWide ? EXPANDED_WIDTH : WIDE_WIDTH),
                  )
                  .child(isWide ? "표준" : "넓게"),
              )
              .child(
                div()
                  .id("sb-collapse-rail")
                  .w(24)
                  .h(22)
                  .rounded(6)
                  .bg(S.pill)
                  .cursor_pointer()
                  .tooltip("아이콘 독으로 축소 (60px)")
                  .flex()
                  .items_center()
                  .justify_center()
                  .text_color(S.muted)
                  .hover((st) => st.bg(S.accent).text_color("#ffffff"))
                  .on_click(() => setSidebarWidth(RAIL_WIDTH))
                  .child(svg("mods/linux/icons/arrow-left.svg").size(13)),
              ),
          ),
      )
      .child(
        // Scrollable Workspaces, Agents, AND Machines & SSH Sections
        v_flex()
          .flex_1()
          .min_h(0)
          .w_full()
          .gap(10)
          .overflow_y_scrollbar()
          .child(
            // 1. SPACES
            v_flex()
              .gap(4)
              .child(
                h_flex()
                  .px(4)
                  .items_center()
                  .justify_between()
                  .child(
                    div()
                      .text_size(10.8)
                      .font_bold()
                      .text_color(S.dim)
                      .child(`스페이스 (${allSpaces.length})`),
                  )
                  .child(
                    div()
                      .id("sb-exp-add-space")
                      .w(20)
                      .h(20)
                      .rounded(5)
                      .cursor_pointer()
                      .tooltip("새 스페이스 추가")
                      .flex()
                      .items_center()
                      .justify_center()
                      .text_color(S.muted)
                      .hover((st) => st.bg(S.pillHover).text_color(S.text))
                      .on_click(() => run("space.new"))
                      .child(svg("mods/linux/icons/plus.svg").size(12)),
                  ),
              )
              .children(allSpaces.map(spaceRow)),
          )
          .child(
            // 2. CODING AGENTS
            v_flex()
              .gap(5)
              .pt(5)
              .border_t_1()
              .border_color(S.border)
              .child(
                h_flex()
                  .px(4)
                  .items_center()
                  .justify_between()
                  .child(
                    div()
                      .text_size(10.8)
                      .font_bold()
                      .text_color(S.dim)
                      .child(`코딩 에이전트 (${sortedAgents.length})`),
                  ),
              )
              .when(sortedAgents.length === 0, (el) =>
                el.child(
                  div()
                    .px(6)
                    .py(4)
                    .text_size(11)
                    .text_color(S.dim)
                    .child("실행 중인 에이전트가 없습니다"),
                ),
              )
              .children(sortedAgents.map(agentRow)),
          )
          .child(
            // 3. MACHINES & SSH CONNECTION SECTION
            v_flex()
              .gap(5)
              .pt(5)
              .border_t_1()
              .border_color(S.border)
              .child(
                h_flex()
                  .px(4)
                  .items_center()
                  .justify_between()
                  .child(
                    h_flex()
                      .id("sb-ssh-fold-toggle")
                      .gap(5)
                      .items_center()
                      .cursor_pointer()
                      .on_click((_e, cx) => {
                        this.sshFolded = !this.sshFolded;
                        cx.notify();
                      })
                      .child(
                        div()
                          .text_size(10.8)
                          .font_bold()
                          .text_color(S.dim)
                          .child(
                            `머신 ${1 + remoteMachines.length} · SSH ${sshEntries.length}`,
                          ),
                      ),
                  )
                  .child(
                    h_flex()
                      .gap(3)
                      .items_center()
                      .child(
                        div()
                          .id("sb-add-machine-btn")
                          .px(6)
                          .h(19)
                          .rounded(5)
                          .bg(S.pill)
                          .cursor_pointer()
                          .tooltip("원격 Herdr 머신 페어링 추가 (machine-add)")
                          .flex()
                          .items_center()
                          .text_size(10)
                          .font_semibold()
                          .text_color(S.muted)
                          .hover((st) => st.bg(S.accent).text_color("#ffffff"))
                          .on_click(() => run("mod.open", { name: "machine-add" }))
                          .child("+ 머신"),
                      )
                      .child(
                        div()
                          .id("sb-open-ssh-hub")
                          .px(6)
                          .h(19)
                          .rounded(5)
                          .bg(sidePanel === "ssh" ? S.accent : S.pill)
                          .cursor_pointer()
                          .tooltip("SSH 빠른 접속 · 북마크 · 머신 허브 열기 (우클릭: 팝업 창)")
                          .flex()
                          .items_center()
                          .text_size(10)
                          .font_semibold()
                          .text_color(sidePanel === "ssh" ? "#ffffff" : S.muted)
                          .hover((st) => st.bg(S.accent).text_color("#ffffff"))
                          .on_click((_e, cx) => {
                            this.refreshRemote(cx);
                            toggleSidePanel("ssh");
                          })
                          .on_mouse_down("right", (_e, cx) => {
                            cx.stop_propagation();
                            this.openSshDialog();
                          })
                          .child("SSH 허브"),
                      ),
                  ),
              )
              .when(!this.sshFolded, (el) =>
                el
                  .child(machineRow(null))
                  .children(remoteMachines.map(machineRow))
                  .when(sshEntries.length > 0, (sub) =>
                    sub
                      .child(
                        div()
                          .px(6)
                          .pt(3)
                          .text_size(10)
                          .font_semibold()
                          .text_color(S.dim)
                          .child("빠른 SSH 호스트"),
                      )
                      .children(sshEntries.map(sshRow)),
                  )
                  .child(
                    h_flex()
                      .id("sb-quick-ssh-connect")
                      .w_full()
                      .h(28)
                      .px(8)
                      .gap(6)
                      .items_center()
                      .rounded(8)
                      .cursor_pointer()
                      .bg(S.pill)
                      .text_size(11)
                      .text_color(S.muted)
                      .hover((st) => st.bg(S.pillHover).text_color(S.text))
                      .on_click(() => toggleSidePanel("ssh"))
                      .child(svg("mods/linux/icons/ssh.svg").size(12.5).text_color(S.accent))
                      .child(div().truncate().child("새 SSH 접속 · 호스트 추가…")),
                  ),
              ),
          ),
      )
      .child(
        // Bottom Active Machine Bar + 2x2 Quick Action Grid
        v_flex()
          .flex_none()
          .w_full()
          .pt(6)
          .gap(5)
          .border_t_1()
          .border_color(S.border)
          .child(
            h_flex()
              .id("sb-active-machine-bar")
              .w_full()
              .h(27)
              .px(8)
              .gap(6)
              .items_center()
              .justify_between()
              .rounded(8)
              .bg(S.tile)
              .border_1()
              .border_color(S.tileBorder)
              .cursor_pointer()
              .tooltip("클릭: SSH & 머신 허브 창 열기 · 우클릭: 머신 설정")
              .hover((st) => st.border_color(S.accent))
              .on_click(() => this.openSshDialog())
              .on_mouse_down("right", (_e, cx) => {
                cx.stop_propagation();
                run("app.settings", { section: "machines" });
              })
              .child(
                h_flex()
                  .gap(6)
                  .items_center()
                  .min_w(0)
                  .child(
                    svg(`mods/linux/icons/${activeMachine ? "server" : "monitor"}.svg`)
                      .size(13)
                      .text_color(S.accent),
                  )
                  .child(
                    div()
                      .truncate()
                      .text_size(11.3)
                      .font_semibold()
                      .text_color(S.text)
                      .child(activeMachine ? `@${activeMachine}` : "이 컴퓨터 (Local)"),
                  ),
              )
              .child(
                div()
                  .text_size(10)
                  .text_color(S.accent)
                  .font_semibold()
                  .child("연결 ▾"),
              ),
          )
          .child(
            h_flex()
              .gap(5)
              .child(
                footBtn(
                  "sb-exp-kanban",
                  "kanban",
                  "칸반 보드",
                  sidePanel === "kanban",
                  () => toggleSidePanel("kanban"),
                ),
              )
              .child(
                footBtn(
                  "sb-exp-ssh",
                  "ssh",
                  "SSH · 머신",
                  sidePanel === "ssh",
                  () => toggleSidePanel("ssh"),
                ),
              ),
          )
          .child(
            h_flex()
              .gap(5)
              .child(
                footBtn(
                  "sb-exp-files",
                  "folder",
                  "파일 트리",
                  sidePanel === "files",
                  () => toggleSidePanel("files"),
                ),
              )
              .child(
                footBtn("sb-exp-apps", "grid", "앱 런처", false, () =>
                  openOverlay({
                    mod: "linux",
                    kind: "dialog",
                    width: 660,
                    height: 460,
                    frame: "none",
                    props: { role: "apps" },
                  }),
                ),
              ),
          ),
      );

    return floating
      ? div().size_full().py(6).pl(6).pr(2).child(inner)
      : inner;
  }

  render() {
    const t = theme();
    const S = shellPalette(t);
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

    const layoutW = sidebarWidth();
    const curWidth =
      layoutW >= EXPAND_THRESHOLD ||
      (this.measuredW && this.measuredW >= EXPAND_THRESHOLD && layoutW >= EXPAND_THRESHOLD)
        ? Math.max(layoutW, this.measuredW || 0)
        : this.measuredW && Math.abs(this.measuredW - layoutW) < 20
          ? this.measuredW
          : layoutW;

    if (curWidth >= EXPAND_THRESHOLD) {
      return this.renderExpanded(
        S,
        t,
        allSpaces,
        activeSpace,
        sortedAgents,
        sidePanel,
        curWidth,
        floating,
      );
    }

    const remoteCount = this.mergedRemoteMachines(allSpaces).length;

    const spaceItem = (s, idx) => {
      const meta = spaceTileMeta(s, idx);
      const badge = statusBadge(S, s.status);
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
          v_flex()
            .absolute()
            .left(0)
            .gap(2)
            .items_center()
            .children(
              s.active
                ? [div().w(3).h(20).rounded_full().bg(S.accent)]
                : Array.from({ length: dots }, () =>
                    div().w(3).h(3).rounded_full().bg(S.dim),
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
            .border_color(s.active ? S.accent : S.tileBorder)
            .bg(s.active ? S.tileActive : S.tile)
            .hover((st) => st.bg(S.tileHover).border_color(s.active ? S.accent : S.border))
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
      const badge = statusBadge(S, a.status);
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
          el.child(div().absolute().left(0).w(3).h(14).rounded_full().bg(S.accent)),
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
                ? S.red
                : a.focused
                  ? S.accent
                  : S.tileBorder,
            )
            .bg(a.focused ? S.tileActive : S.tile)
            .hover((st) => st.bg(S.tileHover))
            .flex()
            .items_center()
            .justify_center()
            .child(programGraphic(a.program, 19, S.text))
            .when(Boolean(badge), (el) => el.child(badge)),
        );
    };

    const inner = v_flex()
      .id("ubuntu-dock")
      .on_size_change((sz, cx) => this.onResize(sz, cx))
      .size_full()
      .py(7)
      .px(4)
      .items_center()
      .justify_between()
      .bg(S.dock)
      .when(!floating, (el) => el.border_r_1().border_color(S.border))
      .when(floating, (el) => el.rounded(16).border_1().border_color(S.border))
      .child(
        v_flex()
          .flex_1()
          .min_h(0)
          .w_full()
          .gap(6)
          .items_center()
          .overflow_y_scrollbar()
          .child(
            // Expand Sidebar Button right at top of the rail
            div()
              .id("ub-expand-sidebar")
              .w(40)
              .h(26)
              .rounded(8)
              .bg(S.pill)
              .cursor_pointer()
              .tooltip("사이드바 확대 (스페이스·에이전트·SSH·머신 보기)")
              .flex()
              .items_center()
              .justify_center()
              .text_color(S.muted)
              .hover((s) => s.bg(S.accent).text_color("#ffffff"))
              .on_click(() => toggleSidebarExpand())
              .child(svg("mods/linux/icons/arrow-right.svg").size(14)),
          )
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
              .text_color(S.dim)
              .hover((s) => s.bg(S.pillHover).text_color(S.text))
              .on_click(() => run("space.new"))
              .child(svg("mods/linux/icons/plus.svg").size(13)),
          )
          .when(sortedAgents.length > 0, (el) =>
            el
              .child(div().w(28).h(1).my(2).bg(S.border))
              .children(sortedAgents.map(agentItem)),
          ),
      )
      .child(
        // Bottom Pinned Launcher Tiles: SSH & Machines, Kanban, Terminal/Agent+, Nautilus Files, 9-Dot App Grid
        v_flex()
          .flex_none()
          .w_full()
          .pt(6)
          .gap(5)
          .items_center()
          .border_t_1()
          .border_color(S.border)
          .child(
            div()
              .id("ub-launch-ssh")
              .relative()
              .w(40)
              .h(38)
              .rounded(11)
              .border_1()
              .border_color(sidePanel === "ssh" ? S.accent : S.tileBorder)
              .bg(sidePanel === "ssh" ? S.orangeSoft : S.tile)
              .cursor_pointer()
              .tooltip("SSH & 원격 머신 연결 (우클릭: 팝업 허브 / 머신 추가)")
              .flex()
              .items_center()
              .justify_center()
              .text_color(sidePanel === "ssh" ? S.accent : S.text)
              .hover((s) => s.bg(S.tileHover).border_color(S.accent))
              .on_click(() => toggleSidePanel("ssh"))
              .on_mouse_down("right", (_e, cx) => {
                cx.stop_propagation();
                this.openSshDialog();
              })
              .child(svg("mods/linux/icons/server.svg").size(17))
              .when(remoteCount > 0 || Boolean(activeSpace?.machine), (el) =>
                el.child(
                  div()
                    .absolute()
                    .bottom(-2)
                    .right(-2)
                    .w(10)
                    .h(10)
                    .rounded_full()
                    .border_2()
                    .border_color(S.dock)
                    .bg(S.green),
                ),
              ),
          )
          .child(
            div()
              .id("ub-launch-kanban")
              .w(40)
              .h(38)
              .rounded(11)
              .border_1()
              .border_color(sidePanel === "kanban" ? S.accent : S.tileBorder)
              .bg(sidePanel === "kanban" ? S.orangeSoft : S.tile)
              .cursor_pointer()
              .tooltip("칸반 보드 열기 (우클릭: 전체 탭으로 열기)")
              .flex()
              .items_center()
              .justify_center()
              .text_color(sidePanel === "kanban" ? S.accent : S.text)
              .hover((s) => s.bg(S.tileHover).border_color(S.accent))
              .on_click(() => toggleSidePanel("kanban"))
              .on_mouse_down("right", (_e, cx) => {
                cx.stop_propagation();
                run("tab.new", {
                  space: activeSpace?.id,
                  name: "Kanban Board",
                  mod: "linux",
                  props: { role: "kanban" },
                });
              })
              .child(svg("mods/linux/icons/kanban.svg").size(17)),
          )
          .child(
            div()
              .id("ub-launch-term")
              .w(40)
              .h(38)
              .rounded(11)
              .border_1()
              .border_color(S.tileBorder)
              .bg(S.tile)
              .cursor_pointer()
              .tooltip("새 터미널 / 코딩 에이전트 실행 (우클릭: 즉시 셸 열기)")
              .flex()
              .items_center()
              .justify_center()
              .text_color(S.text)
              .hover((s) => s.bg(S.tileHover).border_color(S.accent))
              .on_click(() =>
                openOverlay({ mod: "new-menu", kind: "popup", width: 250, height: 512 }),
              )
              .on_mouse_down("right", (_e, cx) => {
                cx.stop_propagation();
                run("tab.new", { space: activeSpace?.id });
              })
              .child(svg("mods/linux/icons/terminal.svg").size(17)),
          )
          .child(
            div()
              .id("ub-launch-files")
              .w(40)
              .h(38)
              .rounded(11)
              .border_1()
              .border_color(sidePanel === "files" ? S.accent : S.tileBorder)
              .bg(sidePanel === "files" ? S.orangeSoft : S.tile)
              .cursor_pointer()
              .tooltip("Nautilus 파일 탐색기 패널")
              .flex()
              .items_center()
              .justify_center()
              .text_color(sidePanel === "files" ? S.accent : "#e97448")
              .hover((s) => s.bg(S.tileHover))
              .on_click(() => toggleSidePanel("files"))
              .child(svg("mods/linux/icons/folder.svg").size(17)),
          )
          .child(
            div()
              .id("ub-app-grid")
              .w(42)
              .h(40)
              .rounded(12)
              .bg(S.pill)
              .cursor_pointer()
              .tooltip("Show Apps — 리눅스 도구·SSH·칸반·에이전트 런처")
              .flex()
              .items_center()
              .justify_center()
              .text_color(S.text)
              .hover((s) => s.bg(S.accent).text_color("#ffffff"))
              .on_click(() =>
                openOverlay({
                  mod: "linux",
                  kind: "dialog",
                  width: 660,
                  height: 460,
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
