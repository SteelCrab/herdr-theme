import { div, svg, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import {
  props,
  closeOverlay,
  openOverlay,
  spaces,
  panes,
  agents,
  knownAgents,
  updates,
  settings,
  theme,
  run,
  shared,
  setShared,
  checking,
  exec,
  window as appWindow,
} from "herdr";
import {
  SHELL,
  RAIL_WIDTH,
  EXPANDED_WIDTH,
  WIDE_WIDTH,
  LINUX_THEMES,
  isLightTheme,
  applyLinuxTheme,
  toggleLightDarkTheme,
  userName,
  shortPath,
  programGraphic,
  leadPane,
  tabLabel,
  spaceTileMeta,
  activeSidePanel,
  toggleSidePanel,
  sidebarWidth,
  setSidebarWidth,
  statusColor,
} from "./helpers.js";
import { linuxTelemetry } from "./topbar.js";

const KNOWN_KEY = "new-menu.agents";
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function cardShell(t, id, child) {
  return v_flex()
    .id(id)
    .size_full()
    .p(14)
    .gap(11)
    .rounded(16)
    .bg(t.popover)
    .border_1()
    .border_color(t.border)
    .text_color(t.foreground)
    .text_size(12.5)
    .child(child);
}

function headerRow(t, title, subtitle, onClose) {
  return h_flex()
    .w_full()
    .items_center()
    .justify_between()
    .child(
      h_flex()
        .gap(8)
        .items_center()
        .child(image("mods/linux/icons/ubuntu.svg").w(18).h(18))
        .child(div().text_size(14).font_bold().text_color(t.foreground).child(title))
        .when(Boolean(subtitle), (el) =>
          el.child(div().text_size(11.5).text_color(t.dim).child(subtitle)),
        ),
    )
    .when(Boolean(onClose), (el) =>
      el.child(
        div()
          .id("ov-close-btn")
          .w(24)
          .h(24)
          .rounded_full()
          .bg(t.hover)
          .text_color(t.muted)
          .cursor_pointer()
          .flex()
          .items_center()
          .justify_center()
          .hover((s) => s.bg(t.accent).text_color("#ffffff"))
          .on_click(onClose)
          .child(svg("mods/linux/icons/close.svg").size(12)),
      ),
    );
}

export class QuickSettingsOverlay {
  init() {}

  render() {
    const t = theme();
    const s = settings() ?? {};
    const light = isLightTheme(t);
    const curTheme = String(shared("linux.theme.current") || (light ? "ubuntu-yaru-light" : "ubuntu-yaru"));
    const zoomPct = Math.round((Number(s.zoom) || 1) * 100);
    const side = activeSidePanel();
    const sbW = sidebarWidth();
    const ov = props()?.overlay;
    const close = () => ov && closeOverlay(ov);

    const togglePill = (id, icon, label, sub, active, onClick) =>
      h_flex()
        .id(id)
        .flex_1()
        .h(44)
        .px(10)
        .gap(8)
        .items_center()
        .rounded(12)
        .cursor_pointer()
        .bg(active ? t.accent : t.raised)
        .border_1()
        .border_color(active ? t.accent : t.border)
        .text_color(active ? "#ffffff" : t.foreground)
        .hover((st) => st.bg(active ? t.accent : t.hover))
        .on_click(onClick)
        .child(
          svg(`mods/linux/icons/${icon}.svg`)
            .size(15)
            .text_color(active ? "#ffffff" : t.muted),
        )
        .child(
          v_flex()
            .min_w(0)
            .child(div().text_size(12).font_semibold().truncate().child(label))
            .child(
              div()
                .text_size(10.2)
                .truncate()
                .text_color(active ? "#ffffffcc" : t.dim)
                .child(sub),
            ),
        );

    const smallAction = (id, label, onClick, active = false) =>
      div()
        .id(id)
        .flex_1()
        .h(28)
        .rounded(8)
        .bg(active ? t.accent : t.raised)
        .border_1()
        .border_color(active ? t.accent : t.border)
        .cursor_pointer()
        .flex()
        .items_center()
        .justify_center()
        .text_size(11.2)
        .font_medium()
        .text_color(active ? "#ffffff" : t.muted)
        .hover((st) => st.bg(active ? t.accent : t.hover).text_color(active ? "#ffffff" : t.foreground))
        .on_click(onClick)
        .child(label);

    return cardShell(
      t,
      "gnome-quick-settings",
      v_flex()
        .size_full()
        .justify_between()
        .gap(9)
        .child(
          // Top system bar inside Quick Settings
          h_flex()
            .w_full()
            .items_center()
            .justify_between()
            .child(
              h_flex()
                .gap(7)
                .items_center()
                .px(9)
                .h(27)
                .rounded_full()
                .bg(t.raised)
                .child(image("mods/linux/icons/tux.svg").w(15).h(15))
                .child(
                  div()
                    .font_semibold()
                    .text_size(12)
                    .child(`${userName()}@${linuxTelemetry.host || "ubuntu"}`),
                ),
            )
            .child(
              h_flex()
                .gap(6)
                .items_center()
                .child(
                  div()
                    .id("qs-about")
                    .px(9)
                    .h(27)
                    .rounded_full()
                    .bg(t.raised)
                    .cursor_pointer()
                    .flex()
                    .items_center()
                    .text_size(11.2)
                    .text_color(t.muted)
                    .hover((st) => st.bg(t.hover).text_color(t.foreground))
                    .on_click(() => {
                      close();
                      openOverlay({
                        mod: "linux",
                        kind: "dialog",
                        width: 530,
                        height: 360,
                        frame: "none",
                        props: { role: "about" },
                      });
                    })
                    .child("Neofetch"),
                )
                .child(
                  div()
                    .id("qs-settings")
                    .w(27)
                    .h(27)
                    .rounded_full()
                    .bg(t.raised)
                    .cursor_pointer()
                    .flex()
                    .items_center()
                    .justify_center()
                    .text_color(t.muted)
                    .hover((st) => st.bg(t.hover).text_color(t.foreground))
                    .tooltip("Herdr 설정 (Ctrl+,)")
                    .on_click(() => {
                      close();
                      run("app.settings");
                    })
                    .child(svg("mods/linux/icons/settings.svg").size(14)),
                ),
            ),
        )
        .child(
          // 2x2 GNOME Quick Toggles (Dark/Light, Kanban, Files, Git)
          v_flex()
            .gap(7)
            .child(
              h_flex()
                .gap(7)
                .child(
                  togglePill(
                    "qs-dark-light",
                    light ? "sun" : "moon",
                    light ? "밝은 테마 켜짐" : "어두운 테마 켜짐",
                    "클릭하여 전환",
                    !light,
                    () => toggleLightDarkTheme(t),
                  ),
                )
                .child(
                  togglePill(
                    "qs-kanban",
                    "kanban",
                    "칸반 보드",
                    side === "kanban" ? "사이드 패널 열림" : "할 일 · 에이전트",
                    side === "kanban",
                    () => toggleSidePanel("kanban"),
                  ),
                ),
            )
            .child(
              h_flex()
                .gap(7)
                .child(
                  togglePill(
                    "qs-files",
                    "folder",
                    "Nautilus",
                    side === "files" ? "열림" : "파일 트리",
                    side === "files",
                    () => toggleSidePanel("files"),
                  ),
                )
                .child(
                  togglePill(
                    "qs-git",
                    "git",
                    "Git Diff",
                    side === "changes" ? "열림" : "변경사항",
                    side === "changes",
                    () => toggleSidePanel("changes"),
                  ),
                ),
            ),
        )
        .child(
          // 4 Theme Presets Selector (2 Dark + 2 Light)
          v_flex()
            .gap(5)
            .p(8)
            .rounded(11)
            .bg(t.raised)
            .border_1()
            .border_color(t.border)
            .child(
              div()
                .text_size(11)
                .font_semibold()
                .text_color(t.dim)
                .child("테마 프리셋 (어두운 테마 / 밝은 테마)"),
            )
            .child(
              h_flex()
                .gap(5)
                .flex_wrap()
                .children(
                  LINUX_THEMES.map((tm) => {
                    const selected = curTheme === tm.id && tm.light === light;
                    return h_flex()
                      .id(`qs-tm-${tm.id}`)
                      .w(150)
                      .h(26)
                      .px(8)
                      .gap(6)
                      .items_center()
                      .rounded(7)
                      .cursor_pointer()
                      .bg(selected ? t.accent : t.surface)
                      .border_1()
                      .border_color(selected ? t.accent : t.border)
                      .text_size(11)
                      .text_color(selected ? "#ffffff" : t.foreground)
                      .hover((st) => st.border_color(t.accent))
                      .on_click(() => applyLinuxTheme(tm.id))
                      .child(
                        div()
                          .w(11)
                          .h(11)
                          .rounded_full()
                          .bg(tm.swatch)
                          .border_1()
                          .border_color(t.border),
                      )
                      .child(div().truncate().child(tm.label));
                  }),
                ),
            ),
        )
        .child(
          // Sidebar Expansion Presets Row
          h_flex()
            .w_full()
            .gap(5)
            .items_center()
            .child(div().text_size(11.2).text_color(t.muted).pr(4).child("사이드바:"))
            .child(
              smallAction(
                "qs-sb-rail",
                "아이콘 독 (60)",
                () => setSidebarWidth(RAIL_WIDTH),
                sbW > 0 && sbW < 148,
              ),
            )
            .child(
              smallAction(
                "qs-sb-exp",
                "확대 (264)",
                () => setSidebarWidth(EXPANDED_WIDTH),
                sbW >= 148 && sbW < 305,
              ),
            )
            .child(
              smallAction(
                "qs-sb-wide",
                "와이드 (328)",
                () => setSidebarWidth(WIDE_WIDTH),
                sbW >= 305,
              ),
            ),
        )
        .child(
          // Display Scale / Zoom row
          h_flex()
            .w_full()
            .h(34)
            .px(10)
            .items_center()
            .justify_between()
            .rounded(10)
            .bg(t.raised)
            .border_1()
            .border_color(t.border)
            .child(div().text_size(11.5).text_color(t.muted).child("화면 배율 (Zoom)"))
            .child(
              h_flex()
                .gap(6)
                .items_center()
                .child(
                  div()
                    .id("qs-zoom-out")
                    .w(22)
                    .h(22)
                    .rounded_full()
                    .bg(t.hover)
                    .cursor_pointer()
                    .flex()
                    .items_center()
                    .justify_center()
                    .hover((st) => st.bg(t.accent).text_color("#ffffff"))
                    .on_click(() => run("app.zoom_out"))
                    .child("−"),
                )
                .child(
                  div()
                    .id("qs-zoom-reset")
                    .px(7)
                    .h(22)
                    .rounded(6)
                    .cursor_pointer()
                    .flex()
                    .items_center()
                    .font_semibold()
                    .hover((st) => st.bg(t.hover))
                    .on_click(() => run("app.zoom_reset"))
                    .child(`${zoomPct}%`),
                )
                .child(
                  div()
                    .id("qs-zoom-in")
                    .w(22)
                    .h(22)
                    .rounded_full()
                    .bg(t.hover)
                    .cursor_pointer()
                    .flex()
                    .items_center()
                    .justify_center()
                    .hover((st) => st.bg(t.accent).text_color("#ffffff"))
                    .on_click(() => run("app.zoom_in"))
                    .child("+"),
                ),
            ),
        )
        .child(
          // Footer quick command buttons
          h_flex()
            .gap(6)
            .child(
              smallAction("qs-kanban-tab", "칸반 전체 탭", () => {
                close();
                run("tab.new", {
                  name: "Kanban Board",
                  mod: "linux",
                  props: { role: "kanban" },
                });
              }),
            )
            .child(
              smallAction("qs-palette", "명령 팔레트", () => {
                close();
                run("app.palette");
              }),
            )
            .child(
              smallAction("qs-layout", "레이아웃 전환", () => {
                close();
                run("layout.switch");
              }),
            ),
        ),
    );
  }
}

export class CalendarCenterOverlay {
  init() {}

  buildMonthGrid(now) {
    const year = now.getFullYear();
    const month = now.getMonth();
    const today = now.getDate();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d, isToday: d === today });
    while (cells.length % 7 !== 0) cells.push(null);
    const weeks = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    return { year, month: month + 1, today, weeks };
  }

  render() {
    const t = theme();
    const ov = props()?.overlay;
    const close = () => ov && closeOverlay(ov);
    const now = new Date();
    const cal = this.buildMonthGrid(now);
    const allAgents = agents();

    return cardShell(
      t,
      "gnome-calendar-center",
      h_flex()
        .size_full()
        .gap(14)
        .child(
          // Left: Agent Notification Center
          v_flex()
            .flex_1()
            .min_w(0)
            .h_full()
            .gap(8)
            .pr(12)
            .border_r_1()
            .border_color(t.border)
            .child(
              h_flex()
                .items_center()
                .justify_between()
                .child(div().font_bold().text_size(13).child("에이전트 알림"))
                .child(
                  div()
                    .text_size(11)
                    .text_color(t.dim)
                    .child(`${allAgents.length}개 실행 중`),
                ),
            )
            .child(
              allAgents.length === 0
                ? v_flex()
                    .flex_1()
                    .items_center()
                    .justify_center()
                    .gap(8)
                    .text_color(t.dim)
                    .child(image("mods/linux/icons/tux.svg").w(34).h(34))
                    .child(div().text_size(12).child("새로운 에이전트 알림이 없습니다"))
                : v_flex()
                    .flex_1()
                    .min_h(0)
                    .gap(6)
                    .overflow_y_scrollbar()
                    .children(
                      allAgents.map((a) =>
                        h_flex()
                          .id(`cal-ag-${a.address}`)
                          .w_full()
                          .p(8)
                          .gap(9)
                          .items_center()
                          .rounded(10)
                          .bg(t.raised)
                          .border_1()
                          .border_color(
                            a.status === "blocked" ? t.blocked : t.border,
                          )
                          .cursor_pointer()
                          .hover((s) => s.bg(t.hover).border_color(t.accent))
                          .on_click(() => {
                            close();
                            run("agent.focus", { terminal: a.address });
                          })
                          .child(programGraphic(a.program, 18, t.foreground))
                          .child(
                            v_flex()
                              .flex_1()
                              .min_w(0)
                              .child(
                                div()
                                  .font_semibold()
                                  .truncate()
                                  .child(a.program?.name || "Agent"),
                              )
                              .child(
                                div()
                                  .text_size(11)
                                  .text_color(t.dim)
                                  .truncate()
                                  .child(`${a.space_name} · 탭 ${a.tab_name}`),
                              ),
                          )
                          .child(
                            div()
                              .px(7)
                              .h(18)
                              .rounded_full()
                              .bg(statusColor(a.status, t) + "28")
                              .text_size(10.5)
                              .font_semibold()
                              .text_color(statusColor(a.status, t))
                              .flex()
                              .items_center()
                              .child(a.status),
                          ),
                      ),
                    ),
            ),
        )
        .child(
          // Right: GNOME Monthly Calendar
          v_flex()
            .w(224)
            .flex_none()
            .h_full()
            .justify_between()
            .child(
              v_flex()
                .gap(2)
                .child(
                  div()
                    .text_size(11.5)
                    .font_semibold()
                    .text_color(t.accent)
                    .child(`${WEEKDAYS[now.getDay()]}요일`),
                )
                .child(
                  div()
                    .text_size(18)
                    .font_bold()
                    .child(`${cal.year}년 ${cal.month}월 ${cal.today}일`),
                ),
            )
            .child(
              v_flex()
                .gap(4)
                .child(
                  h_flex()
                    .justify_between()
                    .children(
                      WEEKDAYS.map((wd) =>
                        div()
                          .w(28)
                          .text_size(10.5)
                          .text_color(t.dim)
                          .flex()
                          .justify_center()
                          .child(wd),
                      ),
                    ),
                )
                .children(
                  cal.weeks.map((week) =>
                    h_flex()
                      .justify_between()
                      .children(
                        week.map((cell) =>
                          div()
                            .w(28)
                            .h(26)
                            .rounded_full()
                            .flex()
                            .items_center()
                            .justify_center()
                            .text_size(11.5)
                            .when(Boolean(cell?.isToday), (el) =>
                              el.bg(t.accent).font_bold().text_color("#ffffff"),
                            )
                            .when(Boolean(cell && !cell.isToday), (el) =>
                              el.text_color(t.foreground),
                            )
                            .child(cell ? String(cell.day) : ""),
                        ),
                      ),
                  ),
                ),
            )
            .child(
              h_flex()
                .px(9)
                .h(28)
                .rounded(8)
                .bg(t.raised)
                .items_center()
                .justify_between()
                .text_size(11)
                .text_color(t.muted)
                .child(div().truncate().child(linuxTelemetry.os || "Ubuntu Linux"))
                .child(
                  div()
                    .text_color(t.accent)
                    .child(
                      linuxTelemetry.load ? `load ${linuxTelemetry.load.split(" ")[0]}` : "GNOME",
                    ),
                ),
            ),
        ),
    );
  }
}

export class ActivitiesOverlay {
  init() {}

  render() {
    const t = theme();
    const ov = props()?.overlay;
    const close = () => ov && closeOverlay(ov);
    const allSpaces = spaces();
    const activeSpace = allSpaces.find((s) => s.active) ?? allSpaces[0];
    const allPanes = panes();

    return cardShell(
      t,
      "gnome-activities-overview",
      v_flex()
        .size_full()
        .gap(12)
        .child(
          headerRow(
            t,
            "GNOME Activities Overview",
            `${allSpaces.length} 워크스페이스 · ${agents().length} 에이전트`,
            close,
          ),
        )
        .child(
          // Top horizontal GNOME Workspace switcher strip
          h_flex()
            .w_full()
            .gap(8)
            .overflow_x_scroll()
            .pb(4)
            .children(
              allSpaces.map((s, idx) => {
                const meta = spaceTileMeta(s, idx);
                return v_flex()
                  .id(`act-ws-${s.id}`)
                  .w(156)
                  .flex_none()
                  .p(9)
                  .gap(5)
                  .rounded(12)
                  .cursor_pointer()
                  .bg(s.active ? t.selected : t.raised)
                  .border_2()
                  .border_color(s.active ? t.accent : t.border)
                  .hover((st) => st.border_color(t.accent))
                  .on_click(() => {
                    run("space.select", { id: s.id });
                  })
                  .child(
                    h_flex()
                      .gap(7)
                      .items_center()
                      .child(
                        div()
                          .w(20)
                          .h(20)
                          .rounded(6)
                          .bg(meta.color)
                          .flex()
                          .items_center()
                          .justify_center()
                          .text_size(11)
                          .font_bold()
                          .text_color("#ffffff")
                          .child(meta.mark),
                      )
                      .child(div().flex_1().truncate().font_semibold().child(s.name)),
                  )
                  .child(
                    div()
                      .text_size(11)
                      .text_color(t.dim)
                      .truncate()
                      .child(
                        `${s.tabs.length} 탭${s.branch ? ` · ${s.branch}` : ""}`,
                      ),
                  );
              }),
            )
            .child(
              v_flex()
                .id("act-ws-new")
                .w(110)
                .flex_none()
                .p(9)
                .rounded(12)
                .bg(t.surface)
                .border_1()
                .border_color(t.border)
                .cursor_pointer()
                .items_center()
                .justify_center()
                .gap(4)
                .text_color(t.muted)
                .hover((st) => st.bg(t.hover).border_color(t.accent).text_color(t.foreground))
                .on_click(() => {
                  close();
                  run("space.new");
                })
                .child(svg("mods/linux/icons/plus.svg").size(16))
                .child(div().text_size(11).child("새 스페이스")),
            ),
        )
        .child(
          // Active Space Windows / Tabs Grid
          v_flex()
            .flex_1()
            .min_h(0)
            .gap(8)
            .child(
              h_flex()
                .items_center()
                .justify_between()
                .child(
                  div()
                    .font_semibold()
                    .text_color(t.muted)
                    .child(
                      activeSpace
                        ? `${activeSpace.name}의 열린 창 (${activeSpace.tabs.length})`
                        : "열린 창",
                    ),
                )
                .child(
                  h_flex()
                    .gap(6)
                    .child(
                      div()
                        .id("act-open-kanban")
                        .px(9)
                        .h(24)
                        .rounded_full()
                        .bg(t.raised)
                        .cursor_pointer()
                        .flex()
                        .items_center()
                        .gap(5)
                        .text_size(11)
                        .text_color(t.muted)
                        .hover((st) => st.bg(t.hover).text_color(t.foreground))
                        .on_click(() => {
                          close();
                          run("tab.new", {
                            space: activeSpace?.id,
                            name: "Kanban Board",
                            mod: "linux",
                            props: { role: "kanban" },
                          });
                        })
                        .child(svg("mods/linux/icons/kanban.svg").size(11.5).text_color(t.accent))
                        .child("칸반 보드 탭 열기"),
                    )
                    .child(
                      div()
                        .id("act-open-picker")
                        .px(9)
                        .h(24)
                        .rounded_full()
                        .bg(t.raised)
                        .cursor_pointer()
                        .flex()
                        .items_center()
                        .gap(5)
                        .text_size(11)
                        .text_color(t.muted)
                        .hover((st) => st.bg(t.hover).text_color(t.foreground))
                        .on_click(() => {
                          close();
                          openOverlay({ mod: "picker", kind: "popup", width: 620, height: 0.78 });
                        })
                        .child(svg("mods/linux/icons/search.svg").size(11.5))
                        .child("전체 검색 (Ctrl+Shift+K)"),
                    ),
                ),
            )
            .child(
              h_flex()
                .flex_1()
                .min_h(0)
                .gap(10)
                .flex_wrap()
                .overflow_y_scrollbar()
                .children(
                  (activeSpace?.tabs ?? []).map((tab) => {
                    const lead = leadPane(allPanes, tab.id);
                    const title = tabLabel(tab, lead);
                    const where = shortPath(lead?.cwd) || "~";
                    return v_flex()
                      .id(`act-win-${tab.id}`)
                      .w(218)
                      .h(102)
                      .p(10)
                      .justify_between()
                      .rounded(12)
                      .cursor_pointer()
                      .bg(t.background)
                      .border_2()
                      .border_color(tab.active ? t.accent : t.border)
                      .hover((st) => st.border_color(t.accent).bg(t.raised))
                      .on_click(() => {
                        if (tab.settled) run("tab.unsettle", { id: tab.id });
                        run("tab.select", { id: tab.id });
                        close();
                      })
                      .child(
                        h_flex()
                          .gap(7)
                          .items_center()
                          .child(programGraphic(lead?.program, 16, t.foreground))
                          .child(div().flex_1().truncate().font_semibold().child(title))
                          .when(Boolean(tab.settled), (el) =>
                            el.child(
                              div()
                                .px(5)
                                .rounded(4)
                                .bg(t.surface)
                                .text_size(10)
                                .text_color(t.dim)
                                .child("최소화"),
                            ),
                          ),
                      )
                      .child(
                        div()
                          .font_family("Ubuntu Sans Mono")
                          .text_size(11)
                          .text_color(t.dim)
                          .truncate()
                          .child(`${userName()}@ubuntu:${where}$`),
                      )
                      .child(
                        h_flex()
                          .items_center()
                          .justify_between()
                          .text_size(10.5)
                          .text_color(t.muted)
                          .child(`${tab.panes}개 분할 창`)
                          .when(Boolean(tab.status), (el) =>
                            el.child(
                              div()
                                .text_color(statusColor(tab.status, t))
                                .font_semibold()
                                .child(tab.status),
                            ),
                          ),
                      );
                  }),
                ),
            ),
        ),
    );
  }
}

export class AppGridOverlay {
  init(_p, cx) {
    const machine = spaces().find((s) => s.active)?.machine;
    const where = machine ?? "";
    this.agents = shared(KNOWN_KEY)?.[where] ?? [];
    if (checking()) return;
    cx.spawn(async (cx) => {
      try {
        this.agents = await knownAgents({ on: machine });
        setShared(KNOWN_KEY, { ...(shared(KNOWN_KEY) || {}), [where]: this.agents });
        cx.notify();
      } catch {}
    });
  }

  render() {
    const t = theme();
    const light = isLightTheme(t);
    const ov = props()?.overlay;
    const close = () => ov && closeOverlay(ov);
    const activeSpace = spaces().find((s) => s.active);

    const installedAgents = (this.agents || []).filter((a) => a.installed);

    const tile = (id, iconEl, title, sub, onClick) =>
      v_flex()
        .id(id)
        .w(114)
        .h(98)
        .p(8)
        .gap(5)
        .items_center()
        .justify_center()
        .rounded(14)
        .cursor_pointer()
        .bg(t.raised)
        .border_1()
        .border_color(t.border)
        .hover((s) => s.bg(t.hover).border_color(t.accent))
        .on_click(() => {
          close();
          onClick();
        })
        .child(
          div()
            .w(42)
            .h(42)
            .rounded(12)
            .bg(t.surface)
            .border_1()
            .border_color(t.border)
            .flex()
            .items_center()
            .justify_center()
            .child(iconEl),
        )
        .child(div().max_w(100).truncate().text_size(11.8).font_semibold().child(title))
        .child(div().max_w(100).truncate().text_size(10).text_color(t.dim).child(sub));

    return cardShell(
      t,
      "gnome-app-grid",
      v_flex()
        .size_full()
        .gap(12)
        .child(headerRow(t, "Show Applications", "리눅스 유틸리티 · 칸반 · 코딩 에이전트", close))
        .child(
          h_flex()
            .flex_1()
            .min_h(0)
            .gap(10)
            .flex_wrap()
            .overflow_y_scrollbar()
            .child(
              tile(
                "app-gnome-term",
                svg("mods/linux/icons/terminal.svg").size(22).text_color(t.accent),
                "GNOME Terminal",
                "기본 인터랙티브 셸",
                () => run("tab.new", { space: activeSpace?.id }),
              ),
            )
            .child(
              tile(
                "app-kanban-tab",
                svg("mods/linux/icons/kanban.svg").size(22).text_color("#e95420"),
                "Kanban Board",
                "4열 작업 · 에이전트 보드",
                () =>
                  run("tab.new", {
                    space: activeSpace?.id,
                    name: "Kanban Board",
                    mod: "linux",
                    props: { role: "kanban" },
                  }),
              ),
            )
            .child(
              tile(
                "app-ssh-hub",
                svg("mods/linux/icons/server.svg").size(22).text_color("#3584e4"),
                "SSH & Machines",
                "SSH 접속 · 원격 머신 연결",
                () =>
                  openOverlay({
                    mod: "linux",
                    kind: "dialog",
                    width: 590,
                    height: 510,
                    frame: "none",
                    props: { role: "ssh" },
                  }),
              ),
            )
            .children(
              installedAgents.map((ag) =>
                tile(
                  `app-ag-${ag.key}`,
                  programGraphic(ag, 22, t.foreground),
                  ag.name,
                  "코딩 에이전트",
                  () => run("tab.new", { space: activeSpace?.id, argv: ag.run }),
                ),
              ),
            )
            .child(
              tile(
                "app-theme-switch",
                svg(`mods/linux/icons/${light ? "moon" : "sun"}.svg`)
                  .size(22)
                  .text_color(light ? "#3584e4" : "#f5c211"),
                light ? "어두운 테마 전환" : "밝은 테마 전환",
                light ? "Yaru Dark 적용" : "Yaru Light 적용",
                () => toggleLightDarkTheme(t),
              ),
            )
            .child(
              tile(
                "app-top",
                svg("mods/linux/icons/cpu.svg").size(22).text_color("#2ec27e"),
                "System Monitor",
                "프로세스 모니터",
                () => {
                  const isWinNative = appWindow()?.platform === "windows" && !settings()?.wsl;
                  const argv = isWinNative
                    ? [
                        "powershell",
                        "-NoLogo",
                        "-Command",
                        "if (Get-Command btop -ErrorAction SilentlyContinue) { btop } else { Get-Process | Sort-Object CPU -Descending | Select-Object -First 30 | Format-Table -AutoSize; Read-Host 'Press Enter to close' }",
                      ]
                    : [
                        "sh",
                        "-c",
                        "command -v btop >/dev/null && exec btop || command -v htop >/dev/null && exec htop || exec top",
                      ];
                  run("tab.new", {
                    space: activeSpace?.id,
                    name: "System Monitor",
                    argv,
                  });
                },
              ),
            )
            .child(
              tile(
                "app-nautilus",
                svg("mods/linux/icons/folder.svg").size(22).text_color("#e97448"),
                "Nautilus Files",
                "파일 탐색 패널",
                () => toggleSidePanel("files"),
              ),
            )
            .child(
              tile(
                "app-git-diff",
                svg("mods/linux/icons/git.svg").size(22).text_color("#9141ac"),
                "Git Changes",
                "저장소 변경사항",
                () => toggleSidePanel("changes"),
              ),
            )
            .child(
              tile(
                "app-neofetch",
                image("mods/linux/icons/tux.svg").w(24).h(24),
                "About Ubuntu",
                "시스템 정보 · Neofetch",
                () =>
                  openOverlay({
                    mod: "linux",
                    kind: "dialog",
                    width: 530,
                    height: 360,
                    frame: "none",
                    props: { role: "about" },
                  }),
              ),
            )
            .child(
              tile(
                "app-settings",
                svg("mods/linux/icons/settings.svg").size(22).text_color(t.muted),
                "Settings",
                "Herdr 환경설정",
                () => run("app.settings"),
              ),
            ),
        ),
    );
  }
}

export class AboutUbuntuOverlay {
  init(_p, cx) {
    this.cpuModel = "";
    this.uptime = "";
    if (checking()) return;
    const plat = appWindow()?.platform || "linux";
    const isWinNative = plat === "windows" && !settings()?.wsl;
    cx.spawn(async (cx) => {
      try {
        if (isWinNative) {
          const r = await exec("powershell", [
            "-NoProfile",
            "-Command",
            "$o = Get-CimInstance Win32_OperatingSystem; $p = (Get-CimInstance Win32_Processor | Select-Object -First 1).Name; $u = (Get-Date) - $o.LastBootUpTime; Write-Output \"$env:COMPUTERNAME|$($o.Caption)|Windows NT $($o.Version)|$p|$($u.Days)d $($u.Hours)h $($u.Minutes)m\"",
          ]);
          if (r.code === 0) {
            const [host, osName, kern, cpu, up] = r.stdout.trim().split("|");
            if (host) linuxTelemetry.host = host.trim();
            if (osName) linuxTelemetry.os = osName.trim();
            if (kern) linuxTelemetry.kernel = kern.trim();
            if (cpu) this.cpuModel = cpu.trim();
            if (up) this.uptime = up.trim();
            cx.notify();
          }
          return;
        }
        if (plat === "macos") {
          const r = await exec("sh", [
            "-c",
            "uname -srn; sw_vers -productVersion 2>/dev/null; sysctl -n machdep.cpu.brand_string 2>/dev/null; uptime 2>/dev/null | sed 's/.*up //;s/, *[0-9]* user.*//'",
          ]);
          if (r.code === 0) {
            const lines = r.stdout.split("\n");
            const u = (lines[0] || "").trim().split(/\s+/);
            if (u.length >= 3) {
              linuxTelemetry.host = (u[1] || "mac").replace(/\.local$/, "");
              linuxTelemetry.kernel = `${u[0]} ${u[2]}`;
            }
            if (lines[1]?.trim()) linuxTelemetry.os = `macOS ${lines[1].trim()}`;
            if (lines[2]?.trim()) this.cpuModel = lines[2].trim();
            if (lines[3]?.trim()) this.uptime = lines[3].trim();
            cx.notify();
          }
          return;
        }
        const r = await exec("sh", [
          "-c",
          "uname -srn; (. /etc/os-release 2>/dev/null && echo \"$PRETTY_NAME\") || echo 'Linux'; grep -m1 'model name' /proc/cpuinfo 2>/dev/null | cut -d: -f2; uptime -p 2>/dev/null || true",
        ]);
        if (r.code === 0) {
          const lines = r.stdout.split("\n");
          const u = (lines[0] || "").trim().split(/\s+/);
          if (u.length >= 3) {
            linuxTelemetry.host = u[1] || linuxTelemetry.host;
            linuxTelemetry.kernel = `${u[0]} ${u[2]}`;
          }
          if (lines[1]?.trim()) linuxTelemetry.os = lines[1].trim();
          if (lines[2]?.trim()) this.cpuModel = lines[2].trim();
          if (lines[3]?.trim()) this.uptime = lines[3].trim().replace(/^up\s+/, "");
          cx.notify();
        }
      } catch {}
    });
  }

  render() {
    const t = theme();
    const light = isLightTheme(t);
    const ov = props()?.overlay;
    const close = () => ov && closeOverlay(ov);
    const up = updates();

    const row = (k, v) =>
      h_flex()
        .gap(8)
        .font_family("Ubuntu Sans Mono")
        .text_size(12)
        .child(div().w(84).flex_none().font_bold().text_color(t.accent).child(k))
        .child(div().flex_1().truncate().text_color(t.foreground).child(v || "—"));

    const swatches = [
      t.ansi1 || "#ed333b",
      t.ansi2 || "#2ec27e",
      t.ansi3 || "#f5c211",
      t.ansi4 || "#3584e4",
      t.ansi5 || "#9141ac",
      t.ansi6 || "#00b4d8",
      SHELL.orange,
      SHELL.aubergine,
    ];

    return cardShell(
      t,
      "ubuntu-neofetch-dialog",
      v_flex()
        .size_full()
        .justify_between()
        .child(headerRow(t, "About This Linux System", "Herdr Ubuntu GNOME Edition", close))
        .child(
          h_flex()
            .flex_1()
            .gap(18)
            .items_center()
            .px(6)
            .child(
              v_flex()
                .w(132)
                .h(180)
                .flex_none()
                .rounded(14)
                .bg(light ? "#fbe8e0" : "#2c001e")
                .border_1()
                .border_color(light ? "#e95420" : "#77216f")
                .items_center()
                .justify_center()
                .gap(10)
                .child(image("mods/linux/icons/ubuntu.svg").w(58).h(58))
                .child(
                  h_flex()
                    .gap(5)
                    .items_center()
                    .child(image("mods/linux/icons/tux.svg").w(16).h(16))
                    .child(
                      div()
                        .font_bold()
                        .text_size(12.5)
                        .text_color(light ? "#241f26" : "#ffffff")
                        .child(light ? "Yaru Light" : "Yaru Dark"),
                    ),
                ),
            )
            .child(
              v_flex()
                .flex_1()
                .min_w(0)
                .gap(5)
                .child(
                  div()
                    .font_family("Ubuntu Sans Mono")
                    .font_bold()
                    .text_size(13)
                    .text_color(t.accent)
                    .child(`${userName()}@${linuxTelemetry.host || "ubuntu"}`),
                )
                .child(div().w_full().h(1).my(2).bg(t.border))
                .child(row("OS", linuxTelemetry.os))
                .child(row("Kernel", linuxTelemetry.kernel || "Linux"))
                .child(
                  row(
                    "DE / Theme",
                    light ? "Ubuntu GNOME · Yaru Light" : "Ubuntu GNOME · Yaru Dark",
                  ),
                )
                .child(row("Font", "Ubuntu Sans / Ubuntu Sans Mono"))
                .when(Boolean(this.cpuModel), (el) => el.child(row("CPU", this.cpuModel)))
                .child(
                  row(
                    "Memory",
                    linuxTelemetry.memUsed && linuxTelemetry.memTotal
                      ? `${linuxTelemetry.memUsed} GiB / ${linuxTelemetry.memTotal} GiB`
                      : "Live",
                  ),
                )
                .when(Boolean(this.uptime), (el) => el.child(row("Uptime", this.uptime)))
                .child(
                  row(
                    "Herdr",
                    `app ${up?.app?.version || "live"} · core ${up?.core?.version || "live"}`,
                  ),
                )
                .child(
                  h_flex()
                    .pt(6)
                    .gap(5)
                    .children(
                      swatches.map((c) => div().w(20).h(10).rounded(3).bg(c)),
                    ),
                ),
            ),
        )
        .child(
          h_flex()
            .w_full()
            .justify_between()
            .items_center()
            .pt(6)
            .border_t_1()
            .border_color(t.border)
            .child(
              div()
                .text_size(11)
                .text_color(t.dim)
                .child("Ctrl+Shift+L 로 언제든 기존 레이아웃과 전환할 수 있습니다."),
            )
            .child(
              div()
                .id("about-ok")
                .px(14)
                .h(28)
                .rounded(8)
                .bg(t.accent)
                .text_color("#ffffff")
                .font_semibold()
                .cursor_pointer()
                .flex()
                .items_center()
                .hover((s) => s.opacity(0.9))
                .on_click(close)
                .child("닫기"),
            ),
        ),
    );
  }
}
