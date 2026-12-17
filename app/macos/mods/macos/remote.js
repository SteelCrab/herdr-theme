import { div, svg } from "gpui-kit";
import { h_flex, v_flex, InputState, Input } from "gpui-base";
import { checking, closeOverlay, focused, hc, machines, props, run, spaces, theme } from "herdr";
import { ICON, glass, isDark } from "./helpers.js";
import {
  loadCoreMachines,
  loadSshConfigHosts,
  openSshSession,
  parseSshSpec,
  readSshBookmarks,
  runInteractiveMachineCmd,
  saveSshBookmarks,
  selectOrOpenMachine,
} from "./ssh-utils.js";

export const REMOTE_W = 620;
export const REMOTE_H = 580;

const STATE = {
  ready: { word: "연결됨", color: "#30d158" },
  loading: { word: "연결 중", color: "#ffd60a" },
  unavailable: { word: "오프라인", color: "#ff453a" },
};

// Row glyph tiles, like System Settings' icons.
const TILE = {
  local: "#0a84ff",
  machine: "#5e5ce6",
  host: "#30b0c7",
  bookmark: "#ff9f0a",
};

const uid = () => `bm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

// 새로운 원격 연결, like Terminal's sheet: Herdr machines (this computer
// first) to open or add a space on, SSH hosts from bookmarks and
// ~/.ssh/config to connect to or pair as a machine, and at the bottom a
// command field (`user@host -p 2222 -i ~/key`) with 북마크, 분할 and 연결.
// A host row fills the field; a double-click connects in a new tab.
export default class RemoteConnection {
  init(_p, cx) {
    this.hosts = null; // null while ~/.ssh/config loads
    this.core = []; // `hc machine ls`
    this.pair = {}; // target -> { state: "adding" | "needs_tty", msg }
    this.input = InputState.new({ placeholder: "ssh user@host -p 22 -i ~/.ssh/key" });
    this.input.on("change", (_e, cx) => cx.notify());
    this.input.on("submit", () => this.connect("tab"));
    if (checking()) {
      this.hosts = [];
      return;
    }
    this.input.focus();
    cx.timer.after(250, () => this.input.focus());
    this.reload(cx);
  }

  close() {
    this.input?.release?.();
  }

  reload(cx) {
    if (checking()) return;
    cx.spawn(async (cx) => {
      const [hosts, core] = await Promise.all([loadSshConfigHosts(), loadCoreMachines()]);
      this.hosts = hosts;
      this.core = core;
      cx.notify();
    });
  }

  done() {
    const ov = props()?.overlay;
    if (ov) closeOverlay(ov);
  }

  spec() {
    return (this.input.value() || "").trim();
  }

  connect(mode, spec = this.spec()) {
    if (!parseSshSpec(spec)) return;
    this.done();
    openSshSession(spec, mode);
  }

  bookmark() {
    const parsed = parseSshSpec(this.spec());
    if (!parsed) return;
    const list = readSshBookmarks();
    if (list.some((b) => b.spec === parsed.raw)) return;
    saveSshBookmarks([{ id: uid(), label: parsed.label, spec: parsed.raw, createdAt: Date.now() }, ...list]);
  }

  // `hc machine add`; a host that needs a password or a first install gets a
  // "터미널에서 진행" row that runs it in a tab.
  pairMachine(target, cx) {
    if (!target || this.pair[target]?.state === "adding") return;
    this.pair[target] = { state: "adding" };
    cx.notify();
    cx.spawn(async (cx) => {
      const r = await hc(["machine", "add", target, "--json"]).catch((e) => ({ code: 1, stderr: String(e), stdout: "" }));
      if (r.code === 0) {
        delete this.pair[target];
        this.core = await loadCoreMachines();
      } else {
        let msg = (r.stderr || r.stdout || "인증 또는 설치가 필요합니다").trim();
        try {
          const parsed = JSON.parse(r.stdout || r.stderr);
          if (parsed?.error?.message) msg = parsed.error.message;
        } catch {}
        this.pair[target] = { state: "needs_tty", msg };
      }
      cx.notify();
    });
  }

  // Live machines, added ones (`hc machine ls`) and any a space runs on.
  machineList() {
    const all = spaces();
    const count = (name) => all.filter((s) => s.machine === name).length;
    const byName = new Map();
    for (const m of machines()) {
      if (m.name) byName.set(m.name, { name: m.name, layout: m.layout, target: null, spaces: count(m.name) });
    }
    for (const cm of this.core) {
      if (!cm.name) continue;
      const cur = byName.get(cm.name) ?? { name: cm.name, layout: "ready", spaces: count(cm.name) };
      cur.target = cm.target || cm.host || null;
      byName.set(cm.name, cur);
    }
    for (const s of all) {
      if (s.machine && !byName.has(s.machine)) {
        byName.set(s.machine, { name: s.machine, layout: "ready", target: null, spaces: count(s.machine) });
      }
    }
    return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  render(cx) {
    const t = theme();
    const g = glass();
    const dark = isDark();
    const spec = this.spec();
    const ok = Boolean(parseSshSpec(spec));
    const pane = focused()?.pane;
    const group = dark ? "#2a2a2d" : "#ffffff";
    const rowHover = dark ? "#ffffff0d" : "#0000000a";
    const btnBg = dark ? "#ffffff1a" : "#0000000f";
    const btnHover = dark ? "#ffffff29" : "#0000001a";
    const field = dark ? "#00000040" : "#ffffff";

    const button = (id, label, onClick, { primary = false, disabled = false, tip } = {}) =>
      div()
        .id(id)
        .flex_none()
        .h(primary ? 28 : 22)
        .px(primary ? 16 : 10)
        .rounded_full()
        .flex()
        .items_center()
        .justify_center()
        .text_size(primary ? 13 : 11.5)
        .font_medium()
        .bg(primary ? (disabled ? btnBg : t.accent) : btnBg)
        .text_color(primary && !disabled ? "#ffffff" : disabled ? t.dim : t.foreground)
        .when(!disabled, (d) =>
          d
            .cursor_pointer()
            .when(!primary, (b) => b.hover((s) => s.bg(btnHover)))
            .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
            .on_click((e, cx) => onClick(e, cx)),
        )
        .when(Boolean(tip), (d) => d.tooltip(tip))
        .child(label);

    const glyph = (color, icon, size = 28) =>
      div()
        .relative()
        .flex_none()
        .size(size)
        .rounded(Math.round(size * 0.26))
        .overflow_hidden()
        .bg(color)
        .flex()
        .items_center()
        .justify_center()
        .child(div().absolute().top_0().left_0().right_0().h(size / 2).bg("#ffffff26"))
        .child(svg(ICON(icon)).size(Math.round(size * 0.57)).text_color("#ffffff"));

    const row = (id, { color, icon, title, badge, sub, on, onClick, actions = [], extra }) =>
      v_flex()
        .id(id)
        .w_full()
        .child(
          h_flex()
            .min_h(48)
            .px(12)
            .py(8)
            .gap(10)
            .items_center()
            .bg(on ? t.selected ?? rowHover : "#00000000")
            .when(Boolean(onClick), (d) => d.cursor_pointer().hover((s) => s.bg(on ? t.selected ?? rowHover : rowHover)).on_click(onClick))
            .child(glyph(color, icon))
            .child(
              v_flex()
                .flex_1()
                .min_w(0)
                .gap(1)
                .child(
                  h_flex()
                    .gap(6)
                    .items_center()
                    .child(div().text_size(13).font_medium().truncate().child(title))
                    .when(Boolean(badge), (d) => d.child(badge)),
                )
                .when(Boolean(sub), (d) => d.child(div().text_size(11).text_color(t.dim).truncate().child(sub))),
            )
            .child(h_flex().flex_none().gap(5).items_center().children(actions)),
        )
        .when(Boolean(extra), (d) => d.child(extra));

    // Rows in a rounded group, divided by inset lines.
    const groupBox = (rows) =>
      v_flex()
        .w_full()
        .rounded(12)
        .overflow_hidden()
        .bg(group)
        .border_1()
        .border_color(g.menuRing)
        .children(rows.flatMap((r, i) => (i ? [div().h(1).ml(50).bg(t.border), r] : [r])));

    const heading = (title, note) =>
      h_flex()
        .px(4)
        .gap(8)
        .items_baseline()
        .child(div().text_size(12).font_semibold().text_color(t.muted).child(title))
        .when(Boolean(note), (d) => d.child(div().text_size(11).text_color(t.dim).child(note)));

    const status = (layout) => {
      const st = STATE[layout] ?? STATE.ready;
      return h_flex()
        .gap(4)
        .items_center()
        .child(div().size(7).rounded_full().bg(st.color))
        .child(div().text_size(10.5).text_color(st.color).child(st.word));
    };

    // Machines: this computer, then the rest.
    const all = spaces();
    const activeMachine = all.find((s) => s.active)?.machine ?? null;
    const list = this.machineList();
    const machineRows = [
      row("rc-local", {
        color: TILE.local,
        icon: "display",
        title: "이 컴퓨터",
        badge: status("ready"),
        sub: `로컬 · 스페이스 ${all.filter((s) => !s.machine).length}개`,
        on: activeMachine === null,
        actions: [
          button("rc-local-go", "이동", () => (this.done(), selectOrOpenMachine(null)), { tip: "로컬 스페이스로 이동" }),
          button("rc-local-new", "새 스페이스", () => (this.done(), run("space.new", { machine: "" }))),
        ],
      }),
      ...list.map((m) =>
        row(`rc-m-${m.name}`, {
          color: TILE.machine,
          icon: "server",
          title: m.name,
          badge: status(m.layout),
          sub: `${m.target ? `${m.target} · ` : ""}스페이스 ${m.spaces}개`,
          on: activeMachine === m.name,
          actions: [
            ...(m.layout === "unavailable"
              ? [button(`rc-m-login-${m.name}`, "로그인", () => (this.done(), runInteractiveMachineCmd("login", m.name)), { tip: `hc machine login ${m.name}` })]
              : []),
            button(`rc-m-go-${m.name}`, "이동", () => (this.done(), selectOrOpenMachine(m.name)), {
              disabled: m.layout !== "ready",
              tip: `${m.name}의 스페이스로 이동 (없으면 만듭니다)`,
            }),
            button(`rc-m-new-${m.name}`, "새 스페이스", () => (this.done(), run("space.new", { machine: m.name }))),
            button(`rc-m-ssh-${m.name}`, "SSH", () => this.connect("tab", m.target || m.name), { tip: "일반 SSH 터미널로 접속" }),
          ],
        }),
      ),
    ];

    // SSH hosts: bookmarks, then ~/.ssh/config, filtered by the field unless
    // it holds a row's own spec (a row was just picked).
    const marks = readSshBookmarks();
    const hosts = this.hosts ?? [];
    const machineNames = new Set(list.flatMap((m) => [m.name, m.target].filter(Boolean)));
    const q = spec.toLowerCase();
    const picked = marks.some((b) => b.spec === spec) || hosts.some((h) => h.alias === spec);
    const match = (...texts) => picked || !q || texts.some((x) => (x ?? "").toLowerCase().includes(q));
    const pick = (value) => (e, cx) => {
      if (e.click_count >= 2) return this.connect("tab", value);
      this.input.set_value(value);
      cx.notify();
    };
    const tabSplit = (id, value) => [
      button(`${id}-tab`, "탭", () => this.connect("tab", value), { tip: `ssh ${value} (새 탭)` }),
      ...(pane ? [button(`${id}-split`, "분할", () => this.connect("split", value), { tip: `ssh ${value} (오른쪽 분할)` })] : []),
    ];

    const markRows = marks
      .filter((b) => match(b.label, b.spec))
      .map((b) =>
        row(`rc-b-${b.id}`, {
          color: TILE.bookmark,
          icon: "star",
          title: b.label,
          sub: b.spec,
          on: spec === b.spec,
          onClick: pick(b.spec),
          actions: [
            ...tabSplit(`rc-b-${b.id}`, b.spec),
            button(`rc-b-rm-${b.id}`, "삭제", () => saveSshBookmarks(readSshBookmarks().filter((x) => x.id !== b.id)), { tip: "북마크 삭제" }),
          ],
        }),
      );

    const hostRows = hosts
      .filter((h) => match(h.alias, h.hostname, h.user, ...h.aliases))
      .map((h) => {
        const where = [h.user ? `${h.user}@` : "", h.hostname || "", h.port ? `:${h.port}` : ""].join("");
        const isMachine = machineNames.has(h.alias) || (h.hostname && machineNames.has(h.hostname));
        const p = this.pair[h.alias];
        return row(`rc-h-${h.alias}`, {
          color: TILE.host,
          icon: "terminal",
          title: h.alias,
          badge: isMachine
            ? div().px(6).h(16).rounded_full().bg("#30d15826").flex().items_center().text_size(10).font_semibold().text_color("#30d158").child("머신")
            : null,
          sub: where || (h.aliases.length ? h.aliases.join(", ") : "~/.ssh/config"),
          on: spec === h.alias,
          onClick: pick(h.alias),
          actions: [
            ...tabSplit(`rc-h-${h.alias}`, h.alias),
            ...(isMachine
              ? []
              : [
                  button(`rc-h-pair-${h.alias}`, p?.state === "adding" ? "추가 중…" : "머신으로 추가", (_e, cx) => this.pairMachine(h.alias, cx), {
                    disabled: p?.state === "adding",
                    tip: "Herdr 머신으로 추가 (hc machine add): 창을 닫아도 원격 터미널이 계속 돕니다",
                  }),
                ]),
          ],
          extra:
            p?.state === "needs_tty"
              ? h_flex()
                  .mx(12)
                  .mb(8)
                  .p(8)
                  .gap(8)
                  .rounded(8)
                  .bg(dark ? "#ff453a1f" : "#ff3b3014")
                  .items_center()
                  .child(div().flex_1().min_w(0).text_size(11).text_color(t.blocked ?? "#ff453a").truncate().child(`로그인이나 설치가 필요합니다: ${p.msg}`))
                  .child(button(`rc-h-tty-${h.alias}`, "터미널에서 진행", () => (this.done(), runInteractiveMachineCmd("add", h.alias))))
              : null,
        });
      });

    const sshRows = [...markRows, ...hostRows];
    const empty = (text) => h_flex().h(44).px(14).items_center().text_size(12).text_color(t.dim).child(text);

    return v_flex()
      .id("mac-remote")
      .size_full()
      .rounded(18)
      .overflow_hidden()
      .bg(g.sheet)
      .border_1()
      .border_color(g.menuRing)
      .shadow_2xl()
      .text_color(t.foreground)
      .on_key_down((e, cx) => {
        if (e.key !== "escape") return;
        cx.stop_propagation();
        this.done();
      })
      .child(
        h_flex()
          .h(60)
          .flex_none()
          .px(18)
          .gap(12)
          .items_center()
          .child(glyph("#30b0c7", "remote", 34))
          .child(
            v_flex()
              .flex_1()
              .min_w(0)
              .child(div().text_size(15).font_semibold().child("새로운 원격 연결"))
              .child(div().text_size(11.5).text_color(t.dim).truncate().child("SSH 호스트에 접속하거나 Herdr 머신에서 스페이스를 엽니다")),
          )
          .child(button("rc-add", "머신 추가…", () => (this.done(), run("mod.open", { name: "machine-add" })), { tip: "새 머신을 단계별로 추가합니다" }))
          .child(button("rc-manage", "관리…", () => (this.done(), run("app.settings", { section: "machines" })), { tip: "설정 › Machines" }))
          .child(button("rc-reload", "새로 고침", (_e, cx) => this.reload(cx)))
          .child(
            div()
              .id("rc-close")
              .flex_none()
              .size(22)
              .rounded_full()
              .bg(btnBg)
              .hover((s) => s.bg(btnHover))
              .flex()
              .items_center()
              .justify_center()
              .cursor_pointer()
              .tooltip("닫기 (Esc)")
              .on_click(() => this.done())
              .child(svg(ICON("close")).size(11).text_color(t.dim)),
          ),
      )
      .child(div().h(1).flex_none().bg(t.border))
      .child(
        v_flex()
          .id("rc-body")
          .flex_1()
          .min_h(0)
          .px(16)
          .py(14)
          .gap(8)
          .overflow_y_scrollbar()
          .child(heading("머신", `${list.length + 1}대`))
          .child(groupBox(machineRows))
          .child(div().h(8).flex_none())
          .child(heading("SSH 호스트", "북마크 · ~/.ssh/config"))
          .child(
            groupBox(
              this.hosts === null
                ? [empty("~/.ssh/config를 읽는 중…")]
                : sshRows.length
                  ? sshRows
                  : [empty(q && !picked ? `"${spec}"와 맞는 호스트가 없습니다. 연결을 누르면 그대로 접속합니다.` : "~/.ssh/config에 호스트가 없습니다. 아래에 주소를 입력하세요.")],
            ),
          ),
      )
      .child(div().h(1).flex_none().bg(t.border))
      .child(
        h_flex()
          .h(60)
          .flex_none()
          .px(16)
          .gap(8)
          .items_center()
          .child(
            h_flex()
              .flex_1()
              .min_w(0)
              .h(30)
              .px(10)
              .gap(8)
              .items_center()
              .rounded(8)
              .bg(field)
              .border_1()
              .border_color(t.border)
              .child(svg(ICON("terminal")).size(14).text_color(t.dim))
              .child(Input.new(this.input).flex_1().h_full().text_size(13).text_color(t.foreground)),
          )
          .child(button("rc-mark", "북마크", () => this.bookmark(), { disabled: !ok, tip: "이 주소를 북마크로 저장" }))
          .child(button("rc-split", "분할", () => this.connect("split"), { disabled: !ok || !pane, tip: "오른쪽 분할에서 접속" }))
          .child(button("rc-go", "연결", () => this.connect("tab"), { primary: true, disabled: !ok, tip: "새 탭에서 접속 (Enter)" })),
      );
  }
}
