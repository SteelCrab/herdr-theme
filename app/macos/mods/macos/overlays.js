import { div, svg, image } from "gpui-kit";
import { h_flex, v_flex, InputState, Input } from "gpui-base";
import {
  agents,
  checking,
  closeOverlay,
  focused,
  hc,
  knownAgents,
  panes,
  props,
  run,
  settings,
  shared,
  setShared,
  spaces,
  theme,
  updates,
  window as appWindow,
} from "herdr";
import {
  ICON,
  LIGHTS,
  activeSidePanel,
  dockShown,
  glass,
  host,
  isDark,
  leadPane,
  menuClock,
  programGraphic,
  setAppearance,
  shortPath,
  since,
  spaceTile,
  statusColor,
  statusWord,
  tabLabel,
  toggleSidePanel,
  userName,
  weekday,
} from "./helpers.js";
import { OPEN, ROW_H, SEP, SEP_H, activate, hintFor, menuItems } from "./menus.js";
import { loadHostFacts, platformKind } from "./sysinfo.js";
import { spaceIcon } from "./projects.js";

const KNOWN_KEY = "new-menu.agents";

function closeSelf() {
  const ov = props()?.overlay;
  if (ov) closeOverlay(ov);
}

// Closes this overlay, then does what was asked.
const then = (go) => () => {
  closeSelf();
  go();
};

function systemMonitorArgv() {
  if (platformKind() === "windows") {
    return ["powershell", "-NoExit", "-Command", "while ($true) { Clear-Host; Get-Process | Sort-Object CPU -Descending | Select-Object -First 25 | Format-Table -AutoSize; Start-Sleep 2 }"];
  }
  return ["sh", "-c", "command -v btop >/dev/null && exec btop; command -v htop >/dev/null && exec htop; exec top"];
}

function openSystemMonitor() {
  const space = spaces().find((s) => s.active);
  run("tab.new", { space: space?.id, name: "활성 상태 보기", argv: systemMonitorArgv() });
}

// A rounded "app icon": gradient plate with a white glyph.
function appPlate(size, from, to, glyph, ratio = 0.52) {
  return div()
    .w(size)
    .h(size)
    .flex_none()
    .rounded(Math.round(size * 0.24))
    .bg(to)
    .border_1()
    .border_color("#ffffff26")
    .flex()
    .items_center()
    .justify_center()
    .child(svg(ICON(glyph)).size(Math.round(size * ratio)).text_color("#ffffff"));
}

function programPlate(program, size, dark) {
  const bg = program?.tile ?? (dark ? "#1c1c1e" : "#2c2c2e");
  const glyph = program?.icon
    ? program.tint
      ? svg(program.icon).size(Math.round(size * 0.56)).text_color(program.color ?? "#ffffff")
      : image(program.icon).w(Math.round(size * 0.6)).h(Math.round(size * 0.6))
    : svg(ICON("terminal")).size(Math.round(size * 0.5)).text_color("#ffffff");
  return div()
    .w(size)
    .h(size)
    .flex_none()
    .rounded(Math.round(size * 0.24))
    .bg(bg)
    .border_1()
    .border_color("#ffffff26")
    .flex()
    .items_center()
    .justify_center()
    .child(glyph);
}

function closeLight(id) {
  return div()
    .id(id)
    .w(12)
    .h(12)
    .flex_none()
    .rounded_full()
    .bg(LIGHTS.close)
    .border_1()
    .border_color(LIGHTS.closeRing)
    .cursor_pointer()
    .flex()
    .items_center()
    .justify_center()
    .hover((s) => s.child(svg(ICON("close")).size(8).text_color(LIGHTS.glyph)))
    .on_click(() => closeSelf());
}

// ───────────────────────── Menu-bar dropdowns ─────────────────────────

export class MenuOverlay {
  init() {}

  render() {
    const t = theme();
    const g = glass();
    const menu = props()?.menu;
    const items = menuItems(menu, props() ?? {});

    return v_flex()
      .id(`mac-menu-${menu}`)
      .size_full()
      .p(5)
      .rounded(9)
      .bg(g.menu)
      .border_1()
      .border_color(g.menuRing)
      .shadow_lg()
      .text_size(13)
      .text_color(t.foreground)
      .children(
        items.map((item, i) => {
          if (item === SEP) return div().h(SEP_H).flex_none().flex().items_center().px(8).child(div().h(1).w_full().bg(g.sep));
          const hint = hintFor(item);
          return h_flex()
            .id(`mac-menu-${menu}-${i}`)
            .h(ROW_H)
            .flex_none()
            .px(6)
            .gap(4)
            .items_center()
            .rounded(5)
            .when(Boolean(item.disabled), (el) => el.opacity(0.4))
            .when(!item.disabled, (el) =>
              el
                .cursor_pointer()
                .hover((s) => s.bg(t.accent).text_color("#ffffff"))
                .on_click(() => {
                  closeSelf();
                  activate(item);
                }),
            )
            .child(
              div()
                .w(16)
                .flex_none()
                .flex()
                .items_center()
                .justify_center()
                .when(Boolean(item.checked), (el) => el.child(svg(ICON("check")).size(11))),
            )
            .child(div().flex_1().min_w(0).truncate().child(item.label))
            .when(Boolean(hint), (el) => el.child(div().flex_none().text_size(12).opacity(0.55).child(hint)));
        }),
      );
  }
}

// ───────────────────────── Spotlight ─────────────────────────

export class SpotlightOverlay {
  init(_p, cx) {
    this.query = "";
    this.at = 0;
    this.apps = shared(KNOWN_KEY)?.[""] ?? [];
    this.handle = cx.focus_handle();
    this.input = InputState.new({ placeholder: "Spotlight 검색" });
    this.input.on("change", (_e, cx) => {
      this.query = this.input.value();
      this.at = 0;
      cx.notify();
    });
    this.input.on("submit", (_e, cx) => this.go(this.results(cx)[this.at]));
    this.input.focus();
    cx.timer.after(250, () => this.input.focus());
    if (checking()) return;
    cx.spawn(async (cx) => {
      try {
        this.apps = await knownAgents({ on: null });
        setShared(KNOWN_KEY, { ...(shared(KNOWN_KEY) || {}), "": this.apps });
        cx.notify();
      } catch {}
    });
  }

  close() {
    this.input?.release?.();
  }

  results(cx) {
    const q = this.query.trim().toLowerCase();
    const space = spaces().find((s) => s.active);
    const allPanes = panes();
    const out = [];
    const t = theme();
    const dark = isDark();

    for (const a of agents()) {
      out.push({
        kind: "에이전트",
        title: a.program?.name ?? "에이전트",
        sub: `${a.space_name} · ${a.tab_name} — ${statusWord(a.status)}`,
        icon: () => programPlate(a.program, 26, dark),
        rank: a.status === "blocked" ? 0 : a.status === "done" ? 1 : 3,
        go: () => run("agent.focus", { terminal: a.address }),
      });
    }
    for (const s of spaces()) {
      for (const tab of s.tabs) {
        const lead = leadPane(allPanes, tab.id);
        out.push({
          kind: "탭",
          title: tabLabel(tab, lead),
          sub: `${s.name} — ${shortPath(lead?.cwd) || "~"}`,
          icon: () => programPlate(lead?.program, 26, dark),
          rank: s.active ? 2 : 4,
          go: () => {
            if (tab.settled) run("tab.unsettle", { id: tab.id });
            run("tab.select", { id: tab.id });
          },
        });
      }
      out.push({
        kind: "스페이스",
        title: s.name,
        sub: `${s.tabs.length}개 탭${s.branch ? ` · ${s.branch}` : ""}`,
        icon: () => {
          const m = spaceTile(s);
          return div()
            .w(26)
            .h(26)
            .rounded(7)
            .bg(m.to)
            .flex()
            .items_center()
            .justify_center()
            .child(svg(spaceIcon(s, cx, this)).size(14).text_color("#ffffff"));
        },
        rank: 5,
        go: () => run("space.select", { id: s.id }),
      });
    }
    const actions = [
      ["새로운 탭", "plus", ["#8e8e93", "#636366"], () => run("tab.new", { space: space?.id })],
      ["새로운 스페이스", "plus", ["#8e8e93", "#636366"], () => run("space.new")],
      ["Mission Control", "mission", ["#7d7aff", "#4b48d6"], OPEN.mission],
      ["Launchpad", "grid", ["#9ea4b0", "#5f6672"], OPEN.launchpad],
      ["새로운 원격 연결 (SSH · 머신)", "remote", ["#64d2ff", "#1f8fa8"], OPEN.remote],
      ["Finder 패널", "folder", ["#6ac4ff", "#1a7cf5"], () => toggleSidePanel("files")],
      ["Git 변경사항", "git", ["#ff9f0a", "#e8590c"], () => toggleSidePanel("changes")],
      ["다크 모드 전환", "moon", ["#5e5ce6", "#3634a3"], () => setAppearance(!isDark())],
      ["시스템 설정", "gear", ["#a1a1a6", "#636366"], () => run("app.settings")],
      ["활성 상태 보기", "monitor", ["#3a3a3c", "#111113"], openSystemMonitor],
      ["이 컴퓨터에 관하여", "info", ["#64d2ff", "#0a84ff"], OPEN.about],
      ["명령 팔레트", "command", ["#8e8e93", "#48484a"], () => run("app.palette")],
      ["레이아웃 전환", "layers", ["#8e8e93", "#48484a"], () => run("layout.switch")],
    ];
    for (const [title, glyph, [from, to], go] of actions) {
      out.push({ kind: "동작", title, sub: "Herdr", icon: () => appPlate(26, from, to, glyph), rank: 6, go });
    }
    for (const app of (this.apps ?? []).filter((x) => x.installed)) {
      out.push({
        kind: "응용 프로그램",
        title: app.name,
        sub: `${app.run.join(" ")} 실행`,
        icon: () => programPlate(app, 26, dark),
        rank: 7,
        go: () => run("tab.new", { space: space?.id, argv: app.run }),
      });
    }

    if (!q) {
      return out
        .filter((r) => r.kind === "에이전트" || r.kind === "동작" || (r.kind === "탭" && r.rank === 2))
        .sort((a, b) => a.rank - b.rank)
        .slice(0, 8);
    }
    return out
      .map((r) => {
        const title = r.title.toLowerCase();
        const score = title.startsWith(q) ? 0 : title.includes(q) ? 1 : r.sub.toLowerCase().includes(q) ? 2 : 9;
        return { r, score };
      })
      .filter((x) => x.score < 9)
      .sort((a, b) => a.score - b.score || a.r.rank - b.r.rank)
      .slice(0, 8)
      .map((x) => x.r);
  }

  go(r) {
    if (!r) return;
    closeSelf();
    r.go();
  }

  render(cx) {
    const t = theme();
    const g = glass();
    const results = this.results(cx);
    if (this.at >= results.length) this.at = Math.max(0, results.length - 1);

    return v_flex()
      .id("mac-spotlight")
      .track_focus(this.handle)
      .size_full()
      .rounded(16)
      .bg(g.menu)
      .border_1()
      .border_color(g.menuRing)
      .shadow_lg()
      .text_color(t.foreground)
      .on_key_down((e, cx) => {
        const k = e.key;
        if (k === "escape") return closeSelf();
        if (k === "down") this.at = Math.min(results.length - 1, this.at + 1);
        else if (k === "up") this.at = Math.max(0, this.at - 1);
        else return;
        cx.stop_propagation();
        cx.notify();
      })
      .child(
        h_flex()
          .h(54)
          .flex_none()
          .px(16)
          .gap(12)
          .items_center()
          .child(svg(ICON("search")).size(20).text_color(t.dim))
          .child(Input.new(this.input).flex_1().h_full().text_size(20).text_color(t.foreground)),
      )
      .child(div().h(1).flex_none().bg(g.sep))
      .child(
        v_flex()
          .flex_1()
          .min_h(0)
          .p(6)
          .gap(1)
          .when(results.length === 0, (el) =>
            el.child(div().p(14).text_size(13).text_color(t.dim).child("결과 없음")),
          )
          .children(
            results.map((r, i) => {
              const on = i === this.at;
              return h_flex()
                .id(`sp-${i}`)
                .h(40)
                .flex_none()
                .px(10)
                .gap(10)
                .items_center()
                .rounded(8)
                .cursor_pointer()
                .bg(on ? t.accent : "#00000000")
                .text_color(on ? "#ffffff" : t.foreground)
                .on_hover((h, cx) => {
                  if (h && this.at !== i) {
                    this.at = i;
                    cx.notify();
                  }
                })
                .on_click(() => this.go(r))
                .child(r.icon())
                .child(
                  v_flex()
                    .flex_1()
                    .min_w(0)
                    .child(div().text_size(13.5).font_medium().truncate().child(r.title))
                    .child(div().text_size(11.5).truncate().opacity(on ? 0.85 : 0.6).child(r.sub)),
                )
                .child(div().flex_none().text_size(11).opacity(on ? 0.85 : 0.5).child(r.kind));
            }),
          ),
      );
  }
}

// ───────────────────────── Control Center ─────────────────────────

export class ControlCenterOverlay {
  init() {}

  render() {
    const t = theme();
    const g = glass();
    const dark = isDark();
    const side = activeSidePanel();
    const zoom = Number(settings()?.zoom) || 1;
    const zoomPct = Math.round(zoom * 100);
    const pane = focused()?.pane;
    const zoomed = Boolean(panes().find((p) => p.pane === pane)?.zoomed);
    const tile = dark ? "#3a3a3ca8" : "#ffffffcc";
    const all = agents();
    const count = (st) => all.filter((a) => a.status === st).length;

    const module = (id, child) =>
      div().id(id).rounded(14).bg(tile).border_1().border_color(g.menuRing).p(10).child(child);

    const circle = (icon, on) =>
      div()
        .w(28)
        .h(28)
        .flex_none()
        .rounded_full()
        .bg(on ? t.accent : dark ? "#ffffff24" : "#0000001a")
        .flex()
        .items_center()
        .justify_center()
        .child(svg(ICON(icon)).size(14).text_color(on ? "#ffffff" : t.foreground));

    const toggleRow = (id, icon, label, sub, on, go) =>
      h_flex()
        .id(id)
        .gap(9)
        .items_center()
        .cursor_pointer()
        .on_click(go)
        .child(circle(icon, on))
        .child(
          v_flex()
            .min_w(0)
            .child(div().text_size(12.5).font_semibold().truncate().child(label))
            .child(div().text_size(11).text_color(t.dim).truncate().child(sub)),
        );

    const square = (id, icon, label, on, go) =>
      module(
        id,
        h_flex()
          .gap(9)
          .items_center()
          .cursor_pointer()
          .on_click(go)
          .child(circle(icon, on))
          .child(div().text_size(12.5).font_semibold().truncate().child(label)),
      ).flex_1();

    const smallSquare = (id, icon, tip, go) =>
      div()
        .id(id)
        .flex_1()
        .h(52)
        .rounded(14)
        .bg(tile)
        .border_1()
        .border_color(g.menuRing)
        .flex()
        .items_center()
        .justify_center()
        .cursor_pointer()
        .tooltip(tip)
        .hover((s) => s.bg(dark ? "#4a4a4cb0" : "#ffffff"))
        .on_click(go)
        .child(svg(ICON(icon)).size(18).text_color(t.foreground));

    const fill = Math.max(0, Math.min(1, (zoom - 0.5) / 1.5));

    return v_flex()
      .id("mac-control")
      .size_full()
      .p(10)
      .gap(8)
      .rounded(18)
      .bg(g.menu)
      .border_1()
      .border_color(g.menuRing)
      .shadow_lg()
      .text_color(t.foreground)
      .child(
        h_flex()
          .gap(8)
          .child(
            module(
              "cc-panels",
              v_flex()
                .gap(10)
                .child(toggleRow("cc-files", "folder", "Finder", side === "files" ? "켬" : "끔", side === "files", () => toggleSidePanel("files")))
                .child(toggleRow("cc-changes", "git", "Git 변경사항", side === "changes" ? "켬" : "끔", side === "changes", () => toggleSidePanel("changes")))
                .child(toggleRow("cc-dock", "layers", "Dock", dockShown() ? "켬" : "끔", dockShown(), () => run("layout.toggle", { id: "dock" }))),
            ).flex_1(),
          )
          .child(
            v_flex()
              .flex_1()
              .gap(8)
              .child(square("cc-dark", "moon", "다크 모드", dark, () => setAppearance(!dark)))
              .child(square("cc-focus", "focus", "집중 모드", zoomed, () => pane && run("pane.zoom", { pane }))),
          ),
      )
      .child(
        module(
          "cc-display",
          v_flex()
            .gap(8)
            .child(div().text_size(12.5).font_semibold().child("디스플레이"))
            .child(
              h_flex()
                .gap(8)
                .items_center()
                .child(
                  div().id("cc-zoom-out").cursor_pointer().on_click(() => run("app.zoom_out")).child(svg(ICON("display")).size(13).text_color(t.dim)),
                )
                .child(
                  div()
                    .flex_1()
                    .h(22)
                    .rounded_full()
                    .bg(dark ? "#ffffff1f" : "#00000014")
                    .relative()
                    .child(
                      div()
                        .absolute()
                        .left(0)
                        .top(0)
                        .h(22)
                        .w(Math.max(22, Math.round(220 * fill)))
                        .rounded_full()
                        .bg("#ffffff")
                        .border_1()
                        .border_color("#00000014"),
                    )
                    .child(
                      h_flex()
                        .absolute()
                        .left(0)
                        .top(0)
                        .size_full()
                        .px(8)
                        .items_center()
                        .justify_between()
                        .text_size(11)
                        .font_semibold()
                        .text_color("#3a3a3c")
                        .child(div().id("cc-zoom-minus").cursor_pointer().px(4).on_click(() => run("app.zoom_out")).child("−"))
                        .child(div().id("cc-zoom-reset").cursor_pointer().on_click(() => run("app.zoom_reset")).text_color(t.foreground).child(`${zoomPct}%`))
                        .child(div().id("cc-zoom-plus").cursor_pointer().px(4).on_click(() => run("app.zoom_in")).text_color(t.foreground).child("+")),
                    ),
                )
                .child(
                  div().id("cc-zoom-in").cursor_pointer().on_click(() => run("app.zoom_in")).child(svg(ICON("display")).size(16).text_color(t.dim)),
                ),
            ),
        ),
      )
      .child(
        module(
          "cc-agents",
          h_flex()
            .id("cc-agents-row")
            .gap(10)
            .items_center()
            .cursor_pointer()
            .on_click(then(OPEN.notifications))
            .child(circle("bell", count("blocked") > 0))
            .child(
              v_flex()
                .flex_1()
                .min_w(0)
                .child(div().text_size(12.5).font_semibold().child("에이전트"))
                .child(
                  h_flex()
                    .gap(10)
                    .text_size(11)
                    .text_color(t.dim)
                    .children(
                      [
                        ["blocked", "입력 필요"],
                        ["working", "작업 중"],
                        ["done", "완료"],
                      ].map(([st, label]) =>
                        h_flex()
                          .gap(4)
                          .items_center()
                          .child(div().w(6).h(6).rounded_full().bg(statusColor(st, t)))
                          .child(`${label} ${count(st)}`),
                      ),
                    ),
                ),
            ),
        ),
      )
      .child(
        h_flex()
          .gap(8)
          .child(smallSquare("cc-layout", "layers", "레이아웃 전환", then(() => run("layout.switch"))))
          .child(smallSquare("cc-palette", "command", "명령 팔레트", then(() => run("app.palette"))))
          .child(smallSquare("cc-search", "search", "Spotlight", then(OPEN.spotlight)))
          .child(smallSquare("cc-settings", "gear", "시스템 설정", then(() => run("app.settings")))),
      );
  }
}

// ───────────────────────── Notification Center ─────────────────────────

export class NotificationCenterOverlay {
  init() {}

  calendar(t, g, now) {
    const y = now.getFullYear();
    const m = now.getMonth();
    const first = new Date(y, m, 1).getDay();
    const days = new Date(y, m + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < first; i++) cells.push(null);
    for (let d = 1; d <= days; d++) cells.push(d);
    while (cells.length % 7) cells.push(null);
    const weeks = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    const head = ["일", "월", "화", "수", "목", "금", "토"];

    return v_flex()
      .gap(3)
      .child(div().text_size(12).font_bold().text_color("#ff453a").child(`${m + 1}월`))
      .child(
        h_flex().children(
          head.map((h) => div().flex_1().text_size(10).font_semibold().text_color(t.dim).flex().justify_center().child(h)),
        ),
      )
      .children(
        weeks.map((w) =>
          h_flex().children(
            w.map((d, i) =>
              div()
                .flex_1()
                .h(20)
                .flex()
                .items_center()
                .justify_center()
                .child(
                  d === null
                    ? div()
                    : div()
                        .w(20)
                        .h(20)
                        .rounded_full()
                        .flex()
                        .items_center()
                        .justify_center()
                        .text_size(11)
                        .when(d === now.getDate(), (el) => el.bg("#ff453a").text_color("#ffffff").font_bold())
                        .when(d !== now.getDate(), (el) => el.text_color(i === 0 ? "#ff6961" : t.foreground))
                        .child(String(d)),
                ),
            ),
          ),
        ),
      );
  }

  render() {
    const t = theme();
    const g = glass();
    const dark = isDark();
    const now = new Date();
    const widget = dark ? "#3a3a3ca8" : "#ffffffcc";
    const order = { blocked: 0, done: 1, working: 2, idle: 3 };
    const list = [...agents()].sort((a, b) => (order[a.status] ?? 4) - (order[b.status] ?? 4) || b.seq - a.seq);

    const card = (a) =>
      h_flex()
        .id(`nc-${a.address}`)
        .flex_none()
        .p(10)
        .gap(10)
        .items_start()
        .rounded(14)
        .bg(widget)
        .border_1()
        .border_color(a.status === "blocked" ? "#ff453a66" : g.menuRing)
        .cursor_pointer()
        .hover((s) => s.bg(dark ? "#48484ab0" : "#ffffff"))
        .on_click(then(() => run("agent.focus", { terminal: a.address })))
        .child(programPlate(a.program, 30, dark))
        .child(
          v_flex()
            .flex_1()
            .min_w(0)
            .gap(1)
            .child(
              h_flex()
                .gap(6)
                .items_center()
                .child(div().flex_1().min_w(0).truncate().text_size(12.5).font_semibold().child(a.program?.name ?? "에이전트"))
                .child(div().flex_none().text_size(10.5).text_color(t.dim).child(since(a.since))),
            )
            .child(div().text_size(12).truncate().text_color(statusColor(a.status, t)).child(statusWord(a.status)))
            .child(div().text_size(11.5).truncate().text_color(t.dim).child(`${a.space_name} · ${a.tab_name}`)),
        );

    const bar = (label, pct, color) =>
      v_flex()
        .gap(3)
        .child(
          h_flex()
            .justify_between()
            .text_size(11)
            .child(div().text_color(t.dim).child(label))
            .child(div().font_semibold().child(pct === null ? "—" : `${pct}%`)),
        )
        .child(
          div()
            .h(6)
            .w_full()
            .rounded_full()
            .bg(dark ? "#ffffff1f" : "#00000014")
            .child(div().h(6).w(Math.max(6, Math.round(2.9 * (pct ?? 0)))).rounded_full().bg(color)),
        );

    const memPct = host.memUsed && host.memTotal ? Math.round((Number(host.memUsed) / Number(host.memTotal)) * 100) : null;

    return v_flex()
      .id("mac-notifications")
      .size_full()
      .p(10)
      .gap(10)
      .rounded(18)
      .bg(g.menu)
      .border_1()
      .border_color(g.menuRing)
      .shadow_lg()
      .text_color(t.foreground)
      .child(
        h_flex()
          .gap(10)
          .child(
            v_flex()
              .flex_1()
              .p(12)
              .gap(2)
              .rounded(14)
              .bg(widget)
              .border_1()
              .border_color(g.menuRing)
              .child(div().text_size(12).font_semibold().text_color("#ff453a").child(weekday(now)))
              .child(div().text_size(34).font_bold().child(String(now.getDate())))
              .child(div().text_size(11.5).text_color(t.dim).child(menuClock(now).split(") ")[1] ?? ""))
              .child(div().text_size(11.5).text_color(t.dim).truncate().child(`${userName()}@${host.name || "localhost"}`)),
          )
          .child(div().flex_1().p(10).rounded(14).bg(widget).border_1().border_color(g.menuRing).child(this.calendar(t, g, now))),
      )
      .child(
        v_flex()
          .p(12)
          .gap(8)
          .rounded(14)
          .bg(widget)
          .border_1()
          .border_color(g.menuRing)
          .child(
            h_flex()
              .justify_between()
              .child(div().text_size(12).font_semibold().child("시스템"))
              .child(div().text_size(11).text_color(t.dim).child(host.load ? `부하 ${host.load}` : "")),
          )
          .child(bar("CPU", host.cpu, t.accent))
          .child(bar(host.memTotal ? `메모리 ${host.memUsed ?? "?"} / ${host.memTotal} GB` : "메모리", memPct, "#30d158")),
      )
      .child(
        h_flex()
          .px(4)
          .justify_between()
          .items_center()
          .child(div().text_size(13).font_bold().child("알림"))
          .child(div().text_size(11).text_color(t.dim).child(list.length ? `에이전트 ${list.length}개` : "")),
      )
      .child(
        v_flex()
          .id("nc-list")
          .flex_1()
          .min_h(0)
          .gap(8)
          .overflow_y_scrollbar()
          .when(list.length === 0, (el) =>
            el.child(div().p(16).rounded(14).bg(widget).text_size(12).text_color(t.dim).flex().justify_center().child("새로운 알림 없음")),
          )
          .children(list.map(card)),
      );
  }
}

// ───────────────────────── Launchpad ─────────────────────────

export class LaunchpadOverlay {
  init(_p, cx) {
    this.apps = shared(KNOWN_KEY)?.[""] ?? [];
    if (checking()) return;
    cx.spawn(async (cx) => {
      try {
        this.apps = await knownAgents({ on: null });
        setShared(KNOWN_KEY, { ...(shared(KNOWN_KEY) || {}), "": this.apps });
        cx.notify();
      } catch {}
    });
  }

  render() {
    const t = theme();
    const dark = isDark();
    const space = spaces().find((s) => s.active);
    const builtins = [
      ["터미널", (s) => appPlate(s, "#3a3a3c", "#111113", "terminal"), () => run("tab.new", { space: space?.id })],
      ["Finder", (s) => appPlate(s, "#6ac4ff", "#1a7cf5", "folder"), () => toggleSidePanel("files")],
      ["Git 변경사항", (s) => appPlate(s, "#ffb340", "#e8590c", "git"), () => toggleSidePanel("changes")],
      ["Mission Control", (s) => appPlate(s, "#7d7aff", "#4b48d6", "mission"), OPEN.mission],
      ["Spotlight", (s) => appPlate(s, "#8e8e93", "#48484a", "search"), OPEN.spotlight],
      ["원격 연결", (s) => appPlate(s, "#64d2ff", "#1f8fa8", "remote"), OPEN.remote],
      ["활성 상태 보기", (s) => appPlate(s, "#30d158", "#1f9d43", "monitor"), openSystemMonitor],
      ["시스템 설정", (s) => appPlate(s, "#a1a1a6", "#636366", "gear", 0.58), () => run("app.settings")],
      ["명령 팔레트", (s) => appPlate(s, "#5e5ce6", "#3634a3", "command"), () => run("app.palette")],
      ["이 컴퓨터에 관하여", (s) => appPlate(s, "#64d2ff", "#0a84ff", "info"), OPEN.about],
    ];
    const apps = (this.apps ?? [])
      .filter((a) => a.installed)
      .map((a) => [a.name, (s) => programPlate(a, s, dark), () => run("tab.new", { space: space?.id, argv: a.run })]);

    const tileView = ([name, plate, go], i) =>
      v_flex()
        .id(`lp-${i}`)
        .w(112)
        .h(118)
        .flex_none()
        .gap(8)
        .items_center()
        .justify_center()
        .rounded(16)
        .cursor_pointer()
        .hover((s) => s.bg(dark ? "#ffffff14" : "#0000000d"))
        .on_click(then(go))
        .child(plate(64))
        .child(div().max_w(104).truncate().text_size(12.5).text_color(dark ? "#f5f5f7" : "#1d1d1f").child(name));

    return v_flex()
      .id("mac-launchpad")
      .size_full()
      .p(24)
      .gap(16)
      .rounded(22)
      .bg(dark ? "#1c1c1eeb" : "#f2f2f7f0")
      .border_1()
      .border_color(dark ? "#ffffff1f" : "#0000001a")
      .shadow_lg()
      .child(
        h_flex()
          .justify_between()
          .items_center()
          .child(div().text_size(15).font_bold().text_color(t.foreground).child("Launchpad"))
          .child(closeLight("lp-close")),
      )
      .child(div().text_size(12).font_semibold().text_color(t.dim).child("Herdr"))
      .child(h_flex().flex_wrap().gap(6).children(builtins.map(tileView)))
      .when(apps.length > 0, (el) =>
        el
          .child(div().text_size(12).font_semibold().text_color(t.dim).child("코딩 에이전트"))
          .child(h_flex().flex_wrap().gap(6).children(apps.map((a, i) => tileView(a, 100 + i)))),
      );
  }
}

// ───────────────────────── Mission Control ─────────────────────────

// Window cards keep a window's shape and get a label under them.
const MC_GAP = 24;
const MC_LABEL = 30;
const MC_RATIO = 0.62;
const MC_MIN_W = 200;
const MC_MAX_W = 640;
// Space thumbnails: a small desktop with its tabs as windows.
const THUMB_W = 156;
const THUMB_H = 92;

// The card width that fits `n` cards into `w`×`h`: try every column count
// and keep the one that gives the largest cards.
function fitCards(n, w, h) {
  let best = 0;
  for (let cols = 1; cols <= Math.max(1, n); cols++) {
    const rows = Math.ceil(n / cols);
    const byW = (w - (cols - 1) * MC_GAP) / cols;
    const byH = ((h - (rows - 1) * MC_GAP) / rows - MC_LABEL) / MC_RATIO;
    best = Math.max(best, Math.min(MC_MAX_W, byW, byH));
  }
  return Math.floor(Math.max(MC_MIN_W, best));
}

// A glass round button (close).
function glassButton(id, icon, tip, g, onClick) {
  return div()
    .id(id)
    .w(30)
    .h(30)
    .flex_none()
    .rounded_full()
    .bg(g.tile)
    .border_1()
    .border_color(g.tileRing)
    .flex()
    .items_center()
    .justify_center()
    .cursor_pointer()
    .tooltip(tip)
    .text_color(g.muted)
    .hover((s) => s.bg(g.press).text_color(g.text))
    .on_click(onClick)
    .child(svg(ICON(icon)).size(11));
}

export class MissionControlOverlay {
  init(_p, cx) {
    this.preview = {};
    this.reading = new Set();
    this.area = null;
    if (checking()) return;
    // Previews stay live while Mission Control is open.
    cx.timer.every(3000, (cx) => this.readPreviews(cx, true));
  }

  // Reads the last lines of each shown tab's lead terminal. Without `again`,
  // only tabs that have no preview yet.
  readPreviews(cx, again = false) {
    const space = spaces().find((s) => s.active);
    const allPanes = panes();
    const todo = (space?.tabs ?? []).filter((tab) => !this.reading.has(tab.id) && (again || !this.preview[tab.id]));
    if (!todo.length) return;
    for (const tab of todo) this.reading.add(tab.id);
    cx.spawn(async (cx) => {
      for (const tab of todo) {
        const lead = leadPane(allPanes, tab.id);
        try {
          if (lead?.terminal) {
            const r = await hc(["read", lead.terminal, "--lines", "40"]);
            if (r.code === 0) {
              const lines = r.stdout.split("\n").map((l) => l.replace(/\s+$/, "")).filter((l) => l.trim());
              this.preview[tab.id] = lines.slice(-16);
            }
          }
        } catch {}
        this.reading.delete(tab.id);
        cx.notify();
      }
    });
  }

  render(cx) {
    const t = theme();
    const g = glass();
    const all = spaces();
    const space = all.find((s) => s.active) ?? all[0];
    const allPanes = panes();
    const tabs = space?.tabs ?? [];
    if (!checking()) this.readPreviews(cx);

    // A space as a small desktop: its color, its tabs as cascading windows,
    // its project icon and its status.
    const thumb = (s) => {
      const m = spaceTile(s);
      const shown = [...s.tabs].sort((a, b) => Number(a.active) - Number(b.active)).slice(-3);
      const win = (tab, i) =>
        div()
          .absolute()
          .left(36 + i * 16)
          .top(12 + i * 10)
          .w(86)
          .h(52)
          .rounded(6)
          .bg(t.background)
          .border_1()
          .border_color(tab.active ? "#ffffffcc" : "#00000026")
          .shadow_md()
          .child(
            h_flex()
              .h(10)
              .px(4)
              .gap(2)
              .items_center()
              .child(div().w(3).h(3).rounded_full().bg(LIGHTS.close))
              .child(div().w(3).h(3).rounded_full().bg(LIGHTS.min))
              .child(div().w(3).h(3).rounded_full().bg(LIGHTS.zoom)),
          )
          .child(
            v_flex()
              .px(5)
              .gap(3)
              .child(div().h(2).w(46).rounded_full().bg(t.dim).opacity(0.5))
              .child(div().h(2).w(60).rounded_full().bg(t.dim).opacity(0.35))
              .child(div().h(2).w(34).rounded_full().bg(t.dim).opacity(0.35)),
          );
      return v_flex()
        .id(`mc-space-${s.id}`)
        .flex_none()
        .gap(6)
        .items_center()
        .cursor_pointer()
        .tooltip(`${s.name} — 탭 ${s.tabs.length}개 (두 번 누르면 이동)`)
        .on_click((e) => {
          run("space.select", { id: s.id });
          if (e.click_count >= 2) closeSelf();
        })
        .child(
          div()
            .relative()
            .w(THUMB_W)
            .h(THUMB_H)
            .rounded(12)
            .bg(m.to)
            .border_2()
            .border_color(s.active ? t.accent : "#ffffff33")
            .hover((st) => st.border_color(s.active ? t.accent : "#ffffffb3"))
            .shadow_md()
            .children(shown.map(win))
            .child(
              div()
                .id(`mc-space-icon-${s.id}`)
                .absolute()
                .left(8)
                .bottom(8)
                .w(24)
                .h(24)
                .rounded(7)
                .bg("#ffffff38")
                .border_1()
                .border_color("#ffffff66")
                .flex()
                .items_center()
                .justify_center()
                .tooltip("아이콘과 색상 바꾸기")
                .hover((st) => st.bg("#ffffff66"))
                .on_mouse_down("left", (e, cx) => {
                  cx.stop_propagation();
                  OPEN.spaceIcon(s.id, e);
                })
                .child(svg(spaceIcon(s, cx, this)).size(13).text_color("#ffffff")),
            )
            .when(Boolean(s.status), (el) =>
              el.child(
                div()
                  .absolute()
                  .top(7)
                  .right(7)
                  .w(9)
                  .h(9)
                  .rounded_full()
                  .bg(statusColor(s.status, t))
                  .border_1()
                  .border_color("#ffffff"),
              ),
            ),
        )
        .child(
          div()
            .max_w(THUMB_W)
            .truncate()
            .text_size(12)
            .text_color(s.active ? t.foreground : t.muted)
            .when(s.active, (d) => d.font_semibold())
            .child(s.name),
        );
    };

    const newSpace = div()
      .id("mc-new-space")
      .w(52)
      .h(THUMB_H)
      .flex_none()
      .rounded(12)
      .border_1()
      .border_color(g.tileRing)
      .bg(g.tile)
      .cursor_pointer()
      .hover((s) => s.bg(g.press))
      .flex()
      .items_center()
      .justify_center()
      .tooltip("새로운 스페이스")
      .on_click(then(() => run("space.new")))
      .child(svg(ICON("plus")).size(18).text_color(g.text));

    // Card size from the space left for the windows.
    const area = this.area ?? { width: 900, height: 420 };
    const cw = fitCards(tabs.length, area.width, area.height);
    const ch = Math.round(cw * MC_RATIO);
    const cols = Math.max(1, Math.floor((area.width + MC_GAP) / (cw + MC_GAP)));
    const rows = Math.ceil(tabs.length / cols);
    const fits = rows * (ch + MC_LABEL) + (rows - 1) * MC_GAP <= area.height;
    const fontSize = Math.max(9, Math.min(12, cw / 36));
    const lineCount = Math.max(2, Math.floor((ch - 28 - 16) / (fontSize * 1.4)));

    const windowCard = (tab) => {
      const lead = leadPane(allPanes, tab.id);
      const title = tabLabel(tab, lead);
      const where = shortPath(lead?.cwd) || "~";
      const lines = (this.preview[tab.id] ?? [`${userName()}@${host.name || "localhost"} ${where} %`]).slice(-lineCount);
      const go = then(() => {
        if (tab.settled) run("tab.unsettle", { id: tab.id });
        run("tab.select", { id: tab.id });
      });
      const card = v_flex()
        .id(`mc-tab-${tab.id}`)
        .w(cw)
        .h(ch)
        .flex_none()
        .rounded(14)
        .bg(t.background)
        .border_1()
        .border_color(tab.active ? t.accent : t.border)
        .when(Boolean(tab.settled), (el) => el.opacity(0.55))
        .shadow_xl()
        .cursor_pointer()
        .hover((s) => s.border_color(t.accent))
        .on_click(go)
        .child(
          h_flex()
            .h(28)
            .flex_none()
            .px(11)
            .gap(6)
            .items_center()
            .child(div().w(10).h(10).rounded_full().bg(LIGHTS.close))
            .child(div().w(10).h(10).rounded_full().bg(LIGHTS.min))
            .child(div().w(10).h(10).rounded_full().bg(LIGHTS.zoom))
            .child(
              div()
                .flex_1()
                .min_w(0)
                .truncate()
                .text_size(11.5)
                .font_semibold()
                .text_color(t.muted)
                .flex()
                .justify_center()
                .child(where),
            )
            .child(
              div()
                .w(10)
                .flex_none()
                .when(Boolean(tab.status), (el) =>
                  el.child(div().w(8).h(8).rounded_full().bg(statusColor(tab.status, t))),
                ),
            ),
        )
        .child(
          v_flex()
            .flex_1()
            .min_h(0)
            .px(12)
            .pb(10)
            .gap(1)
            .overflow_hidden()
            .font_family(settings()?.font_family ?? "Geist Mono")
            .text_size(fontSize)
            .text_color(t.foreground)
            .opacity(0.85)
            .children(lines.map((l) => div().truncate().child(l))),
        );
      // Under the window: its program's icon and title, like macOS.
      const label = h_flex()
        .h(MC_LABEL - 8)
        .max_w(cw)
        .px(10)
        .gap(6)
        .items_center()
        .rounded_full()
        .when(tab.active, (el) => el.bg(g.tile).border_1().border_color(g.tileRing))
        .child(programGraphic(lead?.program, 15, t.foreground))
        .child(
          div()
            .min_w(0)
            .truncate()
            .text_size(12.5)
            .text_color(t.foreground)
            .when(tab.active, (d) => d.font_semibold())
            .child(title),
        )
        .when(tab.panes > 1 || tab.settled, (el) =>
          el.child(div().flex_none().text_size(11).text_color(t.dim).child(tab.settled ? "최소화됨" : `창 ${tab.panes}개`)),
        );
      return v_flex().flex_none().w(cw).gap(8).items_center().child(card).child(label);
    };

    return v_flex()
      .id("mac-mission")
      .relative()
      .size_full()
      .px(26)
      .pt(20)
      .pb(22)
      .gap(18)
      .rounded(26)
      .bg(g.sheet)
      .border_1()
      .border_color(g.menuRing)
      .shadow_2xl()
      .text_color(t.foreground)
      .child(div().absolute().top_0().left(26).right(26).h(1).bg(g.edge))
      // Spaces bar: a glass strip of desktops, centered.
      .child(
        h_flex()
          .flex_none()
          .justify_center()
          .child(
            h_flex()
              .id("mc-spaces")
              .max_w_full()
              .px(16)
              .pt(12)
              .pb(10)
              .gap(16)
              .items_start()
              .rounded(24)
              .bg(g.tile)
              .border_1()
              .border_color(g.tileRing)
              .overflow_x_scroll()
              .children(all.map(thumb))
              .child(newSpace),
          ),
      )
      .child(
        h_flex()
          .flex_none()
          .gap(10)
          .items_center()
          .when(Boolean(space), (el) =>
            el.child(
              div()
                .w(22)
                .h(22)
                .rounded(7)
                .bg(spaceTile(space).to)
                .flex()
                .items_center()
                .justify_center()
                .child(svg(spaceIcon(space, cx, this)).size(12).text_color("#ffffff")),
            ),
          )
          .child(div().text_size(15).font_bold().child(space?.name ?? ""))
          .child(div().text_size(12).text_color(t.dim).child(`창 ${tabs.length}개`))
          .child(div().flex_1())
          .child(div().text_size(11.5).text_color(t.dim).child("창을 누르면 이동 · Esc 닫기")),
      )
      .child(
        h_flex()
          .id("mc-windows")
          .flex_1()
          .min_h(0)
          .flex_wrap()
          .justify_center()
          .when(fits, (el) => el.content_center())
          .when(!fits, (el) => el.content_start())
          .gap(MC_GAP)
          .overflow_y_scrollbar()
          .on_size_change((size, cx) => {
            const zoom = settings()?.zoom || 1;
            const next = { width: size.width / zoom, height: size.height / zoom };
            if (!this.area || Math.abs(this.area.width - next.width) > 1 || Math.abs(this.area.height - next.height) > 1) {
              this.area = next;
              cx.notify();
            }
          })
          .when(tabs.length === 0, (el) =>
            el.child(div().text_size(13).text_color(t.dim).child("이 스페이스에는 창이 없습니다")),
          )
          .children(tabs.map(windowCard)),
      )
      .child(div().absolute().top(18).right(18).child(glassButton("mc-close", "close", "닫기", g, () => closeSelf())));
  }
}

// ───────────────────────── About This Computer ─────────────────────────

export class AboutOverlay {
  init(_p, cx) {
    if (checking() || host.os) return;
    cx.spawn(async (cx) => {
      await loadHostFacts();
      cx.notify();
    });
  }

  render() {
    const t = theme();
    const g = glass();
    const dark = isDark();
    let version = "";
    try {
      version = updates()?.app?.version ?? "";
    } catch {}

    const row = (label, value) =>
      h_flex()
        .gap(10)
        .text_size(12.5)
        .child(div().w(64).flex_none().flex().justify_end().font_semibold().child(label))
        .child(div().flex_1().min_w(0).truncate().text_color(t.muted).child(value || "—"));

    const button = (id, label, go) =>
      div()
        .id(id)
        .h(24)
        .px(12)
        .rounded(6)
        .bg(dark ? "#5a5a5e" : "#ffffff")
        .border_1()
        .border_color(dark ? "#6e6e73" : "#c7c7cc")
        .flex()
        .items_center()
        .text_size(12.5)
        .cursor_pointer()
        .hover((s) => s.bg(dark ? "#6a6a6e" : "#f2f2f7"))
        .on_click(go)
        .child(label);

    return v_flex()
      .id("mac-about")
      .size_full()
      .p(14)
      .rounded(14)
      .bg(g.menu)
      .border_1()
      .border_color(g.menuRing)
      .shadow_lg()
      .text_color(t.foreground)
      .child(h_flex().child(closeLight("about-close")))
      .child(
        h_flex()
          .flex_1()
          .gap(26)
          .px(16)
          .items_center()
          .child(
            div()
              .w(150)
              .h(112)
              .flex_none()
              .rounded(14)
              .bg("#8b4c9f")
              .border_2()
              .border_color(dark ? "#5a5a5e" : "#c7c7cc")
              .flex()
              .items_center()
              .justify_center()
              .child(svg(ICON("apple")).size(46).text_color("#ffffff")),
          )
          .child(
            v_flex()
              .flex_1()
              .min_w(0)
              .gap(5)
              .child(div().text_size(24).font_bold().truncate().child(host.os || "이 컴퓨터"))
              .child(div().text_size(12).text_color(t.dim).mb(6).child(host.kernel ? `버전 ${host.kernel}` : ""))
              .child(row("이름", host.name))
              .child(row("칩", host.chip))
              .child(row("코어", host.cores ? `${host.cores}개` : ""))
              .child(row("메모리", host.memTotal ? `${host.memTotal} GB` : ""))
              .child(row("사용자", userName()))
              .child(row("업타임", host.uptime))
              .child(row("Herdr", version)),
          ),
      )
      .child(
        h_flex()
          .gap(8)
          .justify_center()
          .child(button("about-monitor", "활성 상태 보기…", then(openSystemMonitor)))
          .child(button("about-settings", "시스템 설정…", then(() => run("app.settings")))),
      );
  }
}
