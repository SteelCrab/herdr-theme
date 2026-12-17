import { div, svg, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import {
  spaces,
  agents,
  run,
  checking,
  exec,
  readTextFile,
  openOverlay,
  setWindowTitle,
  settings,
  window as appWindow,
} from "herdr";
import { SHELL, own, activeSidePanel, toggleSidePanel } from "./helpers.js";

// Shared live system telemetry snapshot for overlays (no top-level host calls)
export const linuxTelemetry = {
  cpu: null,
  memUsed: null,
  memTotal: null,
  load: null,
  os: "Ubuntu Linux",
  kernel: "",
  host: "ubuntu",
  uptime: "",
};

const DAYS_KO = ["일", "월", "화", "수", "목", "금", "토"];

function formatGnomeClock(now = new Date()) {
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const day = DAYS_KO[now.getDay()];
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `${m}월 ${d}일 (${day})  ${hh}:${mm}`;
}

function parseCpuLine(line) {
  const parts = (line || "").trim().split(/\s+/).slice(1).map(Number);
  if (parts.length < 4 || parts.some(Number.isNaN)) return null;
  const total = parts.reduce((a, b) => a + b, 0);
  const idle = (parts[3] || 0) + (parts[4] || 0);
  return { total, busy: total - idle };
}

function parseMemInfo(text) {
  if (!text) return null;
  const totalMatch = text.match(/MemTotal:\s+(\d+)/);
  const availMatch = text.match(/MemAvailable:\s+(\d+)/);
  if (!totalMatch || !availMatch) return null;
  const totalKb = Number(totalMatch[1]);
  const availKb = Number(availMatch[1]);
  const usedKb = Math.max(0, totalKb - availKb);
  return {
    usedGiB: (usedKb / 1048576).toFixed(1),
    totalGiB: (totalKb / 1048576).toFixed(1),
  };
}

function winBtn(id, icon, cmd, isClose = false) {
  return own(div())
    .id(id)
    .flex_none()
    .w(22)
    .h(22)
    .rounded_full()
    .flex()
    .items_center()
    .justify_center()
    .cursor_pointer()
    .bg(isClose ? SHELL.orange : SHELL.pill)
    .text_color(isClose ? "#ffffff" : SHELL.muted)
    .hover((s) => s.bg(isClose ? "#ff6633" : SHELL.pillHover).text_color("#ffffff"))
    .on_click(() => run(cmd))
    .child(svg(`mods/linux/icons/${icon}.svg`).size(12));
}

export default class TopBar {
  init(_props, cx) {
    this.clock = formatGnomeClock();
    this.prevCpu = null;
    this.lastTitle = null;
    this.wheelAt = 0;

    if (checking()) return;

    this.loadHostFacts(cx);
    this.sampleStats(cx);
    cx.timer.every(5000, (cx) => {
      if (appWindow()?.visible === false) return;
      this.clock = formatGnomeClock();
      this.sampleStats(cx);
    });
  }

  platformKind() {
    const plat = appWindow()?.platform || "linux";
    if (plat === "windows" && !settings()?.wsl) return "windows";
    if (plat === "macos") return "macos";
    return "linux";
  }

  loadHostFacts(cx) {
    const kind = this.platformKind();
    cx.spawn(async (cx) => {
      try {
        if (kind === "windows") {
          const r = await exec("powershell", [
            "-NoProfile",
            "-Command",
            "$o = Get-CimInstance Win32_OperatingSystem; Write-Output \"$env:COMPUTERNAME|$($o.Caption)|$($o.Version)\"",
          ]);
          if (r.code === 0) {
            const [host, caption, ver] = r.stdout.trim().split("|");
            if (host) linuxTelemetry.host = host.trim();
            if (caption) linuxTelemetry.os = caption.trim();
            if (ver) linuxTelemetry.kernel = `Windows NT ${ver.trim()}`;
            cx.notify();
          }
          return;
        }

        if (kind === "macos") {
          const r = await exec("sh", [
            "-c",
            "uname -srn; sw_vers -productVersion 2>/dev/null || true",
          ]);
          if (r.code === 0) {
            const lines = r.stdout.trim().split("\n");
            const u = (lines[0] || "").split(/\s+/);
            if (u.length >= 3) {
              linuxTelemetry.host = (u[1] || "mac").replace(/\.local$/, "");
              linuxTelemetry.kernel = `${u[0]} ${u[2]}`;
            }
            linuxTelemetry.os = lines[1] ? `macOS ${lines[1].trim()}` : "macOS";
            cx.notify();
          }
          return;
        }

        const r = await exec("sh", [
          "-c",
          "uname -srn; . /etc/os-release 2>/dev/null && printf '%s\\n' \"$PRETTY_NAME\"",
        ]);
        if (r.code === 0) {
          const lines = r.stdout.trim().split("\n");
          const unameParts = (lines[0] || "").split(/\s+/);
          if (unameParts.length >= 3) {
            linuxTelemetry.host = unameParts[1] || "ubuntu";
            linuxTelemetry.kernel = `${unameParts[0]} ${unameParts[2]}`;
          }
          if (lines[1]) linuxTelemetry.os = lines[1].trim();
          cx.notify();
        }
      } catch {}
    });
  }

  sampleStats(cx) {
    const kind = this.platformKind();
    cx.spawn(async (cx) => {
      try {
        if (kind === "windows") {
          const r = await exec("powershell", [
            "-NoProfile",
            "-Command",
            "$o = Get-CimInstance Win32_OperatingSystem; $c = (Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average; Write-Output \"$c|$($o.TotalVisibleMemorySize)|$($o.FreePhysicalMemory)\"",
          ]);
          if (r.code === 0) {
            const [cpuStr, totalStr, freeStr] = r.stdout.trim().split("|");
            const cpuVal = Math.round(Number(cpuStr));
            if (!Number.isNaN(cpuVal)) linuxTelemetry.cpu = Math.min(100, Math.max(0, cpuVal));
            const totalKb = Number(totalStr);
            const freeKb = Number(freeStr);
            if (totalKb > 0 && !Number.isNaN(freeKb)) {
              linuxTelemetry.memTotal = (totalKb / 1048576).toFixed(1);
              linuxTelemetry.memUsed = (Math.max(0, totalKb - freeKb) / 1048576).toFixed(1);
            }
          }
          cx.notify();
          return;
        }

        if (kind === "macos") {
          const r = await exec("sh", [
            "-c",
            "ps -A -o %cpu | awk '{s+=$1} END {print s}'; sysctl -n hw.ncpu hw.memsize vm.loadavg 2>/dev/null; echo '---'; vm_stat 2>/dev/null",
          ]);
          if (r.code === 0) {
            const [headPart, vmPart] = r.stdout.split("---");
            const hLines = (headPart || "").trim().split("\n");
            const sumCpu = parseFloat(hLines[0] || "0");
            const ncpu = parseInt(hLines[1] || "1", 10) || 1;
            const memBytes = parseFloat(hLines[2] || "0");
            if (!Number.isNaN(sumCpu)) {
              linuxTelemetry.cpu = Math.min(100, Math.max(0, Math.round(sumCpu / ncpu)));
            }
            if (memBytes > 0) {
              linuxTelemetry.memTotal = (memBytes / 1073741824).toFixed(1);
            }
            if (hLines[3]) {
              linuxTelemetry.load = hLines[3].replace(/[{}]/g, "").trim();
            }
            if (vmPart) {
              const psMatch = vmPart.match(/page size of (\d+) bytes/);
              const pageSize = psMatch ? Number(psMatch[1]) : 16384;
              const grab = (k) => {
                const m = vmPart.match(new RegExp(`${k}:\\s+(\\d+)`));
                return m ? Number(m[1]) : 0;
              };
              const usedPages =
                grab("Pages active") +
                grab("Pages wired down") +
                grab("Pages occupied by compressor");
              if (usedPages > 0) {
                linuxTelemetry.memUsed = ((usedPages * pageSize) / 1073741824).toFixed(1);
              }
            }
          }
          cx.notify();
          return;
        }

        let statText = null;
        let memText = null;
        let loadText = null;
        try {
          [statText, memText, loadText] = await Promise.all([
            readTextFile("/proc/stat"),
            readTextFile("/proc/meminfo"),
            readTextFile("/proc/loadavg"),
          ]);
        } catch {}

        if (!statText || !memText) {
          const r = await exec("sh", [
            "-c",
            "head -n 1 /proc/stat; echo '---'; grep -E '^(MemTotal|MemAvailable):' /proc/meminfo; echo '---'; cat /proc/loadavg",
          ]);
          if (r.code === 0) {
            const chunks = r.stdout.split("---");
            statText = (chunks[0] || "").trim();
            memText = (chunks[1] || "").trim();
            loadText = (chunks[2] || "").trim();
          }
        }

        if (statText) {
          const firstLine = statText.split("\n")[0];
          const cur = parseCpuLine(firstLine);
          if (cur && this.prevCpu) {
            const dt = cur.total - this.prevCpu.total;
            const db = cur.busy - this.prevCpu.busy;
            if (dt > 0) linuxTelemetry.cpu = Math.min(100, Math.max(0, Math.round((db / dt) * 100)));
          }
          if (cur) this.prevCpu = cur;
        }

        const mem = parseMemInfo(memText);
        if (mem) {
          linuxTelemetry.memUsed = mem.usedGiB;
          linuxTelemetry.memTotal = mem.totalGiB;
        }

        if (loadText) {
          linuxTelemetry.load = loadText.trim().split(/\s+/).slice(0, 3).join(" ");
        }
      } catch {}
      cx.notify();
    });
  }

  render() {
    const allSpaces = spaces();
    const activeSpace = allSpaces.find((s) => s.active) ?? allSpaces[0];
    const allAgents = agents();
    const blocked = allAgents.filter((a) => a.status === "blocked").length;
    const working = allAgents.filter((a) => a.status === "working").length;
    const done = allAgents.filter((a) => a.status === "done").length;
    const sidePanel = activeSidePanel();
    const w = appWindow() ?? {};

    if (!checking() && activeSpace) {
      const wantTitle = `${activeSpace.name} — Ubuntu GNOME · Herdr`;
      if (wantTitle !== this.lastTitle) {
        this.lastTitle = wantTitle;
        setWindowTitle(wantTitle);
      }
    }

    const sysLabel =
      linuxTelemetry.cpu !== null && linuxTelemetry.memUsed
        ? `${linuxTelemetry.cpu}% · ${linuxTelemetry.memUsed}G`
        : linuxTelemetry.memUsed
          ? `${linuxTelemetry.memUsed}G`
          : "GNOME";

    return h_flex()
      .id("gnome-topbar")
      .size_full()
      .px(10)
      .gap(8)
      .items_center()
      .justify_between()
      .bg(SHELL.bar)
      .border_b_1()
      .border_color(SHELL.border)
      .text_size(12.5)
      .when(w.platform === "macos" && w.titlebar === "none" && !w.fullscreen, (el) => el.pl(76))
      .child(
        // LEFT: GNOME 46+ Dynamic Workspace Pill + Active Space App Menu
        h_flex()
          .flex_1()
          .items_center()
          .gap(6)
          .min_w(0)
          .child(
            own(h_flex())
              .id("gn-activities")
              .h(24)
              .px(10)
              .gap(5)
              .items_center()
              .rounded_full()
              .bg(SHELL.pill)
              .cursor_pointer()
              .tooltip("Activities & Workspaces (휠로 스페이스 전환)")
              .hover((s) => s.bg(SHELL.pillHover))
              .on_scroll_wheel((e) => {
                const now = Date.now();
                if (now - this.wheelAt < 120) return;
                const dy = e.delta_lines ? e.delta_lines.y : e.delta?.y ?? 0;
                if (!dy) return;
                this.wheelAt = now;
                run(dy > 0 ? "space.prev" : "space.next");
              })
              .on_click(() =>
                openOverlay({
                  mod: "linux",
                  kind: "dialog",
                  width: 740,
                  height: 460,
                  frame: "none",
                  props: { role: "activities" },
                }),
              )
              .children(
                (allSpaces.length ? allSpaces : [{ id: "empty", active: true }]).slice(0, 8).map((s) =>
                  div()
                    .w(s.active ? 18 : 7)
                    .h(7)
                    .rounded_full()
                    .bg(
                      s.active
                        ? SHELL.orange
                        : s.status === "blocked"
                          ? SHELL.red
                          : s.status === "done"
                            ? SHELL.green
                            : "#6e6475",
                    ),
                ),
              ),
          )
          .when(Boolean(activeSpace), (el) =>
            el.child(
              own(h_flex())
                .id("gn-active-app")
                .h(24)
                .pl(7)
                .pr(10)
                .gap(7)
                .items_center()
                .rounded_full()
                .cursor_pointer()
                .tooltip("스페이스·탭 빠른 전환 (우클릭: 스페이스 메뉴)")
                .hover((s) => s.bg(SHELL.pill))
                .on_click(() =>
                  openOverlay({ mod: "picker", kind: "popup", width: 620, height: 0.78 }),
                )
                .on_mouse_down("right", (_e, cx) => {
                  cx.stop_propagation();
                  openOverlay({
                    mod: "menu",
                    kind: "popup",
                    width: 210,
                    props: { tab: "space", target: { id: activeSpace.id } },
                  });
                })
                .child(image("mods/linux/icons/ubuntu.svg").w(15).h(15).flex_none())
                .child(
                  div()
                    .max_w(160)
                    .truncate()
                    .font_semibold()
                    .text_color(SHELL.text)
                    .child(activeSpace.name),
                )
                .when(Boolean(activeSpace.machine), (b) =>
                  b.child(
                    div()
                      .px(5)
                      .h(16)
                      .rounded(4)
                      .bg("#3584e433")
                      .text_size(10.5)
                      .text_color("#78aeed")
                      .flex()
                      .items_center()
                      .child(`@${activeSpace.machine}`),
                  ),
                )
                .when(Boolean(activeSpace.branch), (b) =>
                  b.child(
                    h_flex()
                      .px(6)
                      .h(17)
                      .gap(4)
                      .items_center()
                      .rounded_full()
                      .bg("#77216f55")
                      .text_size(11)
                      .text_color("#e5b8e0")
                      .child(svg("mods/linux/icons/git.svg").size(11))
                      .child(div().max_w(110).truncate().child(activeSpace.branch)),
                  ),
                ),
            ),
          ),
      )
      .child(
        // CENTER: GNOME Clock & Agent Notification Pill
        own(h_flex())
          .id("gn-clock")
          .h(25)
          .px(12)
          .gap(8)
          .items_center()
          .rounded_full()
          .cursor_pointer()
          .tooltip("캘린더 및 에이전트 알림 센터")
          .hover((s) => s.bg(SHELL.pillHover))
          .on_click(() =>
            openOverlay({
              mod: "linux",
              kind: "popup",
              width: 540,
              height: 330,
              frame: "none",
              props: { role: "calendar" },
            }),
          )
          .child(div().font_semibold().text_color(SHELL.text).child(this.clock))
          .when(blocked > 0, (el) =>
            el.child(
              h_flex()
                .px(7)
                .h(17)
                .gap(4)
                .items_center()
                .rounded_full()
                .bg("#f6615133")
                .text_size(10.5)
                .font_semibold()
                .text_color(SHELL.red)
                .child(div().w(6).h(6).rounded_full().bg(SHELL.red))
                .child(`${blocked} 대기`),
            ),
          )
          .when(blocked === 0 && working > 0, (el) =>
            el.child(
              h_flex()
                .px(7)
                .h(17)
                .gap(5)
                .items_center()
                .rounded_full()
                .bg(SHELL.orangeSoft)
                .text_size(10.5)
                .font_medium()
                .text_color("#ff8a61")
                .child(svg("mods/linux/icons/spinner.svg").size(10).spin(900))
                .child(`${working}`),
            ),
          )
          .when(blocked === 0 && working === 0 && done > 0, (el) =>
            el.child(div().w(7).h(7).rounded_full().bg(SHELL.green)),
          ),
      )
      .child(
        // RIGHT: System Telemetry, Nautilus/Git Drawer Toggles, Quick Settings, Yaru Window Controls
        h_flex()
          .flex_1()
          .justify_end()
          .items_center()
          .gap(5)
          .child(
            own(h_flex())
              .id("gn-sysmon")
              .h(24)
              .px(9)
              .gap(5)
              .items_center()
              .rounded_full()
              .bg(SHELL.pill)
              .cursor_pointer()
              .tooltip("시스템 정보 (Neofetch)")
              .text_size(11.5)
              .text_color(SHELL.muted)
              .hover((s) => s.bg(SHELL.pillHover).text_color(SHELL.text))
              .on_click(() =>
                openOverlay({
                  mod: "linux",
                  kind: "dialog",
                  width: 530,
                  height: 360,
                  frame: "none",
                  props: { role: "about" },
                }),
              )
              .child(svg("mods/linux/icons/cpu.svg").size(13).text_color(SHELL.orange))
              .child(sysLabel),
          )
          .child(
            own(h_flex())
              .id("gn-drawers")
              .h(24)
              .px(4)
              .gap(2)
              .items_center()
              .rounded_full()
              .bg(SHELL.pill)
              .child(
                div()
                  .id("gn-toggle-files")
                  .w(24)
                  .h(20)
                  .rounded_full()
                  .flex()
                  .items_center()
                  .justify_center()
                  .cursor_pointer()
                  .tooltip("Nautilus 파일 패널 토글")
                  .bg(sidePanel === "files" ? SHELL.orange : "#00000000")
                  .text_color(sidePanel === "files" ? "#ffffff" : SHELL.muted)
                  .hover((s) =>
                    s.bg(sidePanel === "files" ? SHELL.orange : SHELL.pillHover).text_color("#ffffff"),
                  )
                  .on_click(() => toggleSidePanel("files"))
                  .child(svg("mods/linux/icons/folder.svg").size(13)),
              )
              .child(
                div()
                  .id("gn-toggle-changes")
                  .w(24)
                  .h(20)
                  .rounded_full()
                  .flex()
                  .items_center()
                  .justify_center()
                  .cursor_pointer()
                  .tooltip("Git 변경사항 패널 토글")
                  .bg(sidePanel === "changes" ? SHELL.orange : "#00000000")
                  .text_color(sidePanel === "changes" ? "#ffffff" : SHELL.muted)
                  .hover((s) =>
                    s.bg(sidePanel === "changes" ? SHELL.orange : SHELL.pillHover).text_color("#ffffff"),
                  )
                  .on_click(() => toggleSidePanel("changes"))
                  .child(svg("mods/linux/icons/git.svg").size(13)),
              ),
          )
          .child(
            own(h_flex())
              .id("gn-quick")
              .h(24)
              .px(9)
              .gap(7)
              .items_center()
              .rounded_full()
              .bg(SHELL.pill)
              .cursor_pointer()
              .tooltip("GNOME 빠른 설정 (테마·배율·팔레트)")
              .text_color(SHELL.muted)
              .hover((s) => s.bg(SHELL.pillHover).text_color(SHELL.text))
              .on_click(() =>
                openOverlay({
                  mod: "linux",
                  kind: "popup",
                  width: 332,
                  height: 326,
                  frame: "none",
                  props: { role: "quick" },
                }),
              )
              .child(image("mods/linux/icons/tux.svg").w(14).h(14))
              .child(svg("mods/linux/icons/sliders.svg").size(13))
              .child(svg("mods/linux/icons/settings.svg").size(13)),
          )
          .when(Boolean(w.buttons), (el) =>
            el.child(
              h_flex()
                .pl(4)
                .gap(6)
                .items_center()
                .child(winBtn("gn-win-min", "min", "window.minimize"))
                .child(winBtn("gn-win-max", w.maximized ? "restore" : "max", "window.maximize"))
                .child(winBtn("gn-win-close", "close", "window.close", true)),
            ),
          ),
      );
  }
}
