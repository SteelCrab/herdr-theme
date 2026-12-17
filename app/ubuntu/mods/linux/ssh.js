import { div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import {
  spaces,
  machines,
  focused,
  hc,
  theme,
  props,
  run,
  closeOverlay,
  checking,
} from "herdr";
import {
  loadSshConfigHosts,
  loadCoreMachines,
  readSshBookmarks,
  saveSshBookmarks,
  parseSshSpec,
  openSshSession,
  selectOrOpenMachine,
  runInteractiveMachineCmd,
} from "./ssh-utils.js";

function uid() {
  return `bm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export default class SshMachineHub {
  init(_p, cx) {
    this.sshHosts = null; // null while loading
    this.coreList = [];
    this.spec = "";
    this.inputFocused = false;
    this.pairStatus = {}; // target -> { state: "adding" | "needs_tty" | "error", msg?: string }

    this.input = InputState.new({
      placeholder: "user@host [-p 2222] [-i ~/key.pem] 입력 후 Enter…",
    });
    this.input.on("change", (_e, cx) => {
      this.spec = this.input.value();
      cx.notify();
    });
    this.input.on("submit", () => {
      this.connectTyped("tab");
    });
    this.input.on("focus", (_e, cx) => {
      this.inputFocused = true;
      cx.notify();
    });
    this.input.on("blur", (_e, cx) => {
      this.inputFocused = false;
      cx.notify();
    });

    if (checking()) {
      this.sshHosts = [];
      return;
    }

    this.reload(cx);
  }

  reload(cx) {
    if (checking()) return;
    cx.spawn(async (cx) => {
      const [hosts, core] = await Promise.all([
        loadSshConfigHosts(),
        loadCoreMachines(),
      ]);
      this.sshHosts = hosts;
      this.coreList = core;
      cx.notify();
    });
  }

  closeIfOverlay() {
    const ov = props()?.overlay;
    if (ov) closeOverlay(ov);
  }

  connectTyped(mode = "tab") {
    const raw = (this.input.value() || this.spec || "").trim();
    if (!raw) return;
    this.closeIfOverlay();
    openSshSession(raw, mode);
  }

  bookmarkTyped() {
    const raw = (this.input.value() || this.spec || "").trim();
    const parsed = parseSshSpec(raw);
    if (!parsed) return;
    const list = readSshBookmarks();
    if (list.some((b) => b.spec === parsed.raw)) return;
    saveSshBookmarks([
      { id: uid(), label: parsed.label, spec: parsed.raw, createdAt: Date.now() },
      ...list,
    ]);
    this.spec = "";
    this.input.set_value("");
  }

  removeBookmark(id) {
    saveSshBookmarks(readSshBookmarks().filter((b) => b.id !== id));
  }

  pairMachine(target, cx) {
    const cleaned = (target || "").trim();
    if (!cleaned || this.pairStatus[cleaned]?.state === "adding") return;
    this.pairStatus[cleaned] = { state: "adding" };
    cx.notify();

    cx.spawn(async (cx) => {
      const r = await hc(["machine", "add", cleaned, "--json"]).catch((e) => ({
        code: 1,
        stderr: String(e),
        stdout: "",
      }));
      if (r.code === 0) {
        delete this.pairStatus[cleaned];
        this.coreList = await loadCoreMachines();
      } else {
        let msg = (r.stderr || r.stdout || "인증 또는 herdr-core 설치 필요").trim();
        try {
          const parsed = JSON.parse(r.stdout || r.stderr);
          if (parsed?.error?.message) msg = parsed.error.message;
        } catch {}
        this.pairStatus[cleaned] = {
          state: "needs_tty",
          msg,
        };
      }
      cx.notify();
    });
  }

  mergedMachines() {
    const live = machines();
    const allSpaces = spaces();
    const byName = new Map();

    for (const m of live) {
      if (!m.name) continue;
      byName.set(m.name, {
        name: m.name,
        layout: m.layout,
        target: null,
        spacesCount: allSpaces.filter((s) => s.machine === m.name).length,
      });
    }
    for (const cm of this.coreList || []) {
      if (!cm.name) continue;
      const cur = byName.get(cm.name) || {
        name: cm.name,
        layout: "ready",
        spacesCount: allSpaces.filter((s) => s.machine === cm.name).length,
      };
      cur.target = cm.target || cm.host || null;
      cur.lingerWarn = cm.keeps_running_after_logout === false;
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

  render() {
    const t = theme();
    const pr = props() ?? {};
    const ov = pr.overlay;
    const isDrawer = Boolean(pr.drawer);
    const allSpaces = spaces();
    const activeSpace = allSpaces.find((s) => s.active);
    const activeMachine = activeSpace?.machine ?? null;
    const localSpacesCount = allSpaces.filter((s) => !s.machine).length;
    const focPane = focused()?.pane;

    const remoteMachines = this.mergedMachines();
    const addedSet = new Set();
    for (const m of remoteMachines) {
      addedSet.add(m.name);
      if (m.target) addedSet.add(m.target);
    }

    const bookmarks = readSshBookmarks();
    const configHosts = this.sshHosts ?? [];
    const query = (this.spec || "").trim().toLowerCase();
    const looksLikeQuickSpec = query.includes("@") || query.includes(" -");

    const filteredBookmarks =
      !query || looksLikeQuickSpec
        ? bookmarks
        : bookmarks.filter(
            (b) =>
              b.label.toLowerCase().includes(query) ||
              b.spec.toLowerCase().includes(query),
          );

    const filteredHosts =
      !query || looksLikeQuickSpec
        ? configHosts
        : configHosts.filter(
            (h) =>
              h.alias.toLowerCase().includes(query) ||
              (h.hostname || "").toLowerCase().includes(query) ||
              (h.user || "").toLowerCase().includes(query),
          );

    const smallBtn = (id, label, tip, onClick, primary = false) =>
      h_flex()
        .id(id)
        .h(23)
        .px(8)
        .items_center()
        .justify_center()
        .rounded(6)
        .cursor_pointer()
        .tooltip(tip)
        .bg(primary ? t.accent : t.raised)
        .border_1()
        .border_color(primary ? t.accent : t.border)
        .text_size(10.8)
        .font_semibold()
        .text_color(primary ? "#ffffff" : t.foreground)
        .hover((s) =>
          s
            .bg(primary ? t.accent : t.hover)
            .border_color(t.accent),
        )
        .on_click(onClick)
        .child(label);

    return v_flex()
      .id("ubuntu-ssh-hub")
      .size_full()
      .min_h(0)
      .p(12)
      .gap(10)
      .rounded(ov ? 16 : 0)
      .bg(isDrawer ? t.surface : t.popover)
      .when(Boolean(ov), (el) => el.border_1().border_color(t.border))
      .text_color(t.foreground)
      .text_size(12)
      .child(
        // Header: title (and close) on top, actions below, so a 360px drawer never clips the title
        v_flex()
          .w_full()
          .gap(8)
          .child(
            h_flex()
              .w_full()
              .gap(7)
              .items_center()
              .child(svg("mods/linux/icons/server.svg").size(16).text_color(t.accent))
              .child(div().flex_1().min_w(0).text_size(13.5).font_bold().truncate().child("SSH & 머신 연결"))
              .when(isDrawer || Boolean(ov), (el) =>
                el.child(
                  div()
                    .id("ssh-hub-close")
                    .w(24)
                    .h(24)
                    .flex_none()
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
          )
          .child(
            h_flex()
              .gap(4)
              .items_center()
              .child(
                smallBtn(
                  "ssh-open-machine-add",
                  "+ 머신 페어링",
                  "Herdr 원격 머신 추가 마법사 열기 (hc machine add)",
                  () => {
                    this.closeIfOverlay();
                    run("mod.open", { name: "machine-add" });
                  },
                  true,
                ),
              )
              .child(
                smallBtn(
                  "ssh-open-machine-settings",
                  "관리",
                  "Herdr 설정 > Machines 열기",
                  () => {
                    this.closeIfOverlay();
                    run("app.settings", { section: "machines" });
                  },
                ),
              )
              .child(
                smallBtn(
                  "ssh-refresh",
                  "새로고침",
                  "~/.ssh/config 및 연결된 머신 다시 읽기",
                  (_e, cx) => this.reload(cx),
                ),
              ),
          ),
      )
      .child(
        // Direct SSH Quick-Connect & Bookmark Bar
        v_flex()
          .w_full()
          .p(8)
          .gap(6)
          .rounded(11)
          .bg(t.raised)
          .border_1()
          .border_color(t.border)
          .child(
            div()
              .text_size(10.8)
              .font_semibold()
              .text_color(t.dim)
              .child("빠른 SSH 터미널 접속 / 북마크 추가"),
          )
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
                  .text_size(12.2)
                  .text_color(t.foreground),
              )
              .child(
                smallBtn(
                  "ssh-quick-tab",
                  "새 탭 SSH",
                  "입력한 주소로 새 터미널 탭에서 SSH 접속",
                  () => this.connectTyped("tab"),
                  true,
                ).h(32).px(10),
              ),
          )
          .child(
            h_flex()
              .w_full()
              .justify_between()
              .items_center()
              .gap(5)
              .child(
                div()
                  .text_size(10.5)
                  .text_color(t.dim)
                  .truncate()
                  .child("예: ubuntu@10.0.0.5 -p 2222 -i ~/.ssh/key.pem"),
              )
              .child(
                h_flex()
                  .gap(4)
                  .items_center()
                  .when(Boolean(focPane), (el) =>
                    el.child(
                      smallBtn(
                        "ssh-quick-split",
                        "우측 분할 SSH",
                        "현재 터미널 옆 분할 창으로 SSH 접속",
                        () => this.connectTyped("split"),
                      ),
                    ),
                  )
                  .child(
                    smallBtn(
                      "ssh-quick-bookmark",
                      "+ 북마크 저장",
                      "사이드바 SSH 목록에 고정 저장",
                      (_e, cx) => {
                        this.bookmarkTyped();
                        cx.notify();
                      },
                    ),
                  ),
              ),
          ),
      )
      .child(
        // Scrollable Body: 1) Herdr Remote Machines  2) SSH Bookmarks & ~/.ssh/config Hosts
        v_flex()
          .flex_1()
          .min_h(0)
          .w_full()
          .gap(10)
          .overflow_y_scrollbar()
          .child(
            // SECTION 1: HERDR MACHINES
            v_flex()
              .w_full()
              .gap(5)
              .child(
                h_flex()
                  .items_center()
                  .justify_between()
                  .child(
                    div()
                      .text_size(11)
                      .font_bold()
                      .text_color(t.dim)
                      .child(`연결된 Herdr 머신 (${1 + remoteMachines.length})`),
                  )
                  .child(
                    div()
                      .text_size(10.5)
                      .text_color(t.dim)
                      .child("창을 닫아도 원격 에이전트 유지"),
                  ),
              )
              .child(
                // Local computer card
                h_flex()
                  .id("ssh-mach-local")
                  .w_full()
                  .p(8)
                  .gap(8)
                  .items_center()
                  .rounded(10)
                  .bg(activeMachine === null ? t.selected : t.background)
                  .border_1()
                  .border_color(activeMachine === null ? t.accent : t.border)
                  .child(svg("mods/linux/icons/monitor.svg").size(16).text_color(t.accent))
                  .child(
                    v_flex()
                      .flex_1()
                      .min_w(0)
                      .child(
                        h_flex()
                          .gap(6)
                          .items_center()
                          .child(div().font_semibold().child("이 컴퓨터 (Local)"))
                          .child(div().w(7).h(7).rounded_full().bg("#2ec27e")),
                      )
                      .child(
                        div()
                          .text_size(10.5)
                          .text_color(t.dim)
                          .child(`로컬 스페이스 ${localSpacesCount}개`),
                      ),
                  )
                  .child(
                    h_flex()
                      .gap(4)
                      .child(
                        smallBtn("ssh-local-go", "이동", "로컬 스페이스로 전환", () => {
                          this.closeIfOverlay();
                          selectOrOpenMachine(null);
                        }),
                      )
                      .child(
                        smallBtn("ssh-local-new", "+ 스페이스", "새 로컬 스페이스 생성", () => {
                          this.closeIfOverlay();
                          run("space.new", { machine: "" });
                        }),
                      ),
                  ),
              )
              .children(
                remoteMachines.map((m) => {
                  const isCur = activeMachine === m.name;
                  const dotColor =
                    m.layout === "ready"
                      ? "#2ec27e"
                      : m.layout === "loading"
                        ? "#f5c211"
                        : "#f66151";
                  const statusWord =
                    m.layout === "ready"
                      ? "연결됨"
                      : m.layout === "loading"
                        ? "연결 중"
                        : "오프라인";
                  return h_flex()
                    .id(`ssh-mach-${m.name}`)
                    .w_full()
                    .p(8)
                    .gap(8)
                    .items_center()
                    .rounded(10)
                    .bg(isCur ? t.selected : t.background)
                    .border_1()
                    .border_color(isCur ? t.accent : t.border)
                    .child(svg("mods/linux/icons/server.svg").size(16).text_color(t.accent))
                    .child(
                      v_flex()
                        .flex_1()
                        .min_w(0)
                        .child(
                          h_flex()
                            .gap(6)
                            .items_center()
                            .child(div().font_semibold().truncate().child(m.name))
                            .child(div().w(7).h(7).rounded_full().bg(dotColor))
                            .child(
                              div()
                                .text_size(10.5)
                                .text_color(dotColor)
                                .child(statusWord),
                            ),
                        )
                        .child(
                          div()
                            .text_size(10.5)
                            .text_color(t.dim)
                            .truncate()
                            .child(
                              `${m.target ? `${m.target} · ` : ""}스페이스 ${m.spacesCount}개`,
                            ),
                        ),
                    )
                    .child(
                      h_flex()
                        .gap(4)
                        .items_center()
                        .when(m.layout === "unavailable", (el) =>
                          el.child(
                            smallBtn(
                              `ssh-mach-login-${m.name}`,
                              "로그인",
                              `터미널에서 hc machine login ${m.name} 실행`,
                              () => {
                                this.closeIfOverlay();
                                runInteractiveMachineCmd("login", m.name);
                              },
                              true,
                            ),
                          ),
                        )
                        .child(
                          smallBtn(
                            `ssh-mach-open-${m.name}`,
                            "열기",
                            `${m.name} 머신의 스페이스 열기`,
                            () => {
                              this.closeIfOverlay();
                              selectOrOpenMachine(m.name);
                            },
                            m.layout === "ready",
                          ),
                        )
                        .child(
                          smallBtn(
                            `ssh-mach-new-${m.name}`,
                            "+ 스페이스",
                            `${m.name}에 새 원격 스페이스 만들기`,
                            () => {
                              this.closeIfOverlay();
                              run("space.new", { machine: m.name });
                            },
                          ),
                        )
                        .child(
                          smallBtn(
                            `ssh-mach-tty-${m.name}`,
                            "SSH",
                            "일반 SSH 터미널로 접속",
                            () => {
                              this.closeIfOverlay();
                              openSshSession(m.target || m.name, "tab");
                            },
                          ),
                        ),
                    );
                }),
              ),
          )
          .child(
            // SECTION 2: SAVED SSH BOOKMARKS + ~/.ssh/config HOSTS
            v_flex()
              .w_full()
              .gap(5)
              .pt(6)
              .border_t_1()
              .border_color(t.border)
              .child(
                h_flex()
                  .items_center()
                  .justify_between()
                  .child(
                    div()
                      .text_size(11)
                      .font_bold()
                      .text_color(t.dim)
                      .child(
                        `SSH 호스트 (${filteredBookmarks.length + filteredHosts.length})`,
                      ),
                  )
                  .child(
                    div()
                      .text_size(10.5)
                      .text_color(t.dim)
                      .child("북마크 & ~/.ssh/config"),
                  ),
              )
              .when(
                this.sshHosts === null,
                (el) =>
                  el.child(
                    div()
                      .py(10)
                      .text_size(11.5)
                      .text_color(t.dim)
                      .child("~/.ssh/config 읽는 중…"),
                  ),
              )
              .when(
                this.sshHosts !== null &&
                  filteredBookmarks.length === 0 &&
                  filteredHosts.length === 0,
                (el) =>
                  el.child(
                    v_flex()
                      .py(16)
                      .px(10)
                      .rounded(10)
                      .bg(t.background)
                      .border_1()
                      .border_color(t.border)
                      .items_center()
                      .gap(4)
                      .text_color(t.dim)
                      .child(div().text_size(11.8).child("등록된 SSH 호스트가 없습니다"))
                      .child(
                        div()
                          .text_size(10.8)
                          .child("위 입력창에 user@host를 입력해 바로 접속하거나 북마크로 저장하세요"),
                      ),
                  ),
              )
              .children(
                filteredBookmarks.map((bm) =>
                  h_flex()
                    .id(`ssh-bm-${bm.id}`)
                    .w_full()
                    .p(8)
                    .gap(8)
                    .items_center()
                    .rounded(10)
                    .bg(t.background)
                    .border_1()
                    .border_color(t.border)
                    .hover((s) => s.border_color(t.accent))
                    .child(svg("mods/linux/icons/ssh.svg").size(15).text_color(t.accent))
                    .child(
                      v_flex()
                        .flex_1()
                        .min_w(0)
                        .child(
                          h_flex()
                            .gap(5)
                            .items_center()
                            .child(div().font_semibold().truncate().child(bm.label))
                            .child(
                              div()
                                .px(5)
                                .rounded(4)
                                .bg(t.accent + "22")
                                .text_size(9.8)
                                .text_color(t.accent)
                                .child("북마크"),
                            ),
                        )
                        .child(
                          div()
                            .text_size(10.5)
                            .text_color(t.dim)
                            .truncate()
                            .child(`ssh ${bm.spec}`),
                        ),
                    )
                    .child(
                      h_flex()
                        .gap(4)
                        .items_center()
                        .child(
                          smallBtn(
                            `ssh-bm-tab-${bm.id}`,
                            "SSH 탭",
                            "새 탭으로 SSH 접속",
                            () => {
                              this.closeIfOverlay();
                              openSshSession(bm.spec, "tab", `SSH: ${bm.label}`);
                            },
                            true,
                          ),
                        )
                        .when(Boolean(focPane), (el) =>
                          el.child(
                            smallBtn(
                              `ssh-bm-sp-${bm.id}`,
                              "분할",
                              "우측 분할 창으로 SSH 접속",
                              () => {
                                this.closeIfOverlay();
                                openSshSession(bm.spec, "split", `SSH: ${bm.label}`);
                              },
                            ),
                          ),
                        )
                        .child(
                          div()
                            .id(`ssh-bm-del-${bm.id}`)
                            .w(22)
                            .h(22)
                            .rounded(6)
                            .cursor_pointer()
                            .tooltip("북마크 삭제")
                            .flex()
                            .items_center()
                            .justify_center()
                            .text_color(t.dim)
                            .hover((s) => s.bg("#e01b24").text_color("#ffffff"))
                            .on_click((_e, cx) => {
                              this.removeBookmark(bm.id);
                              cx.notify();
                            })
                            .child(svg("mods/linux/icons/trash.svg").size(11.5)),
                        ),
                    ),
                ),
              )
              .children(
                filteredHosts.map((h) => {
                  const sub = [
                    [h.user, h.hostname].filter(Boolean).join("@"),
                    h.port ? `:${h.port}` : "",
                  ].join("");
                  const alreadyMachine = addedSet.has(h.alias) || (h.hostname && addedSet.has(h.hostname));
                  const pState = this.pairStatus[h.alias];

                  return v_flex()
                    .w_full()
                    .gap(4)
                    .p(8)
                    .rounded(10)
                    .bg(t.background)
                    .border_1()
                    .border_color(t.border)
                    .hover((s) => s.border_color(t.accent))
                    .child(
                      h_flex()
                        .w_full()
                        .gap(8)
                        .items_center()
                        .child(svg("mods/linux/icons/terminal.svg").size(15).text_color(t.muted))
                        .child(
                          v_flex()
                            .flex_1()
                            .min_w(0)
                            .child(div().font_semibold().truncate().child(h.alias))
                            .when(Boolean(sub), (el) =>
                              el.child(
                                div()
                                  .text_size(10.5)
                                  .text_color(t.dim)
                                  .truncate()
                                  .child(sub),
                              ),
                            ),
                        )
                        .child(
                          h_flex()
                            .gap(4)
                            .items_center()
                            .child(
                              smallBtn(
                                `ssh-cfg-tab-${h.alias}`,
                                "SSH 탭",
                                `ssh ${h.alias} (새 탭)`,
                                () => {
                                  this.closeIfOverlay();
                                  openSshSession(h.alias, "tab");
                                },
                                true,
                              ),
                            )
                            .when(Boolean(focPane), (el) =>
                              el.child(
                                smallBtn(
                                  `ssh-cfg-sp-${h.alias}`,
                                  "분할",
                                  `ssh ${h.alias} (우측 분할)`,
                                  () => {
                                    this.closeIfOverlay();
                                    openSshSession(h.alias, "split");
                                  },
                                ),
                              ),
                            )
                            .when(!alreadyMachine, (el) =>
                              el.child(
                                smallBtn(
                                  `ssh-cfg-pair-${h.alias}`,
                                  pState?.state === "adding" ? "연결중…" : "+ 머신",
                                  "이 호스트를 Herdr 원격 머신으로 등록 (hc machine add)",
                                  (_e, cx) => this.pairMachine(h.alias, cx),
                                ),
                              ),
                            )
                            .when(alreadyMachine, (el) =>
                              el.child(
                                div()
                                  .px(6)
                                  .h(21)
                                  .rounded(5)
                                  .bg("#2ec27e22")
                                  .text_size(10)
                                  .font_semibold()
                                  .text_color("#2ec27e")
                                  .flex()
                                  .items_center()
                                  .child("머신됨"),
                              ),
                            ),
                        ),
                    )
                    .when(pState?.state === "needs_tty", (el) =>
                      el.child(
                        h_flex()
                          .w_full()
                          .p(6)
                          .gap(6)
                          .rounded(7)
                          .bg(t.surface)
                          .items_center()
                          .justify_between()
                          .child(
                            div()
                              .flex_1()
                              .min_w(0)
                              .truncate()
                              .text_size(10.5)
                              .text_color(t.blocked)
                              .child(`대화형 인증/설치 필요: ${pState.msg}`),
                          )
                          .child(
                            smallBtn(
                              `ssh-cfg-ttyadd-${h.alias}`,
                              "터미널에서 진행",
                              `새 탭에서 hc machine add ${h.alias} 실행`,
                              () => {
                                this.closeIfOverlay();
                                runInteractiveMachineCmd("add", h.alias);
                              },
                              true,
                            ),
                          ),
                      ),
                    );
                }),
              ),
          ),
      );
  }
}
