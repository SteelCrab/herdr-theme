import { exec, readTextFile, settings, window as appWindow } from "herdr";
import { host } from "./helpers.js";

// Reads CPU, memory and OS facts for the menu bar and About overlay.
// Linux reads /proc; macOS uses sysctl/vm_stat/sw_vers; native Windows uses CIM.

export function platformKind() {
  const plat = appWindow()?.platform || "linux";
  if (plat === "windows" && !settings()?.wsl) return "windows";
  return plat === "macos" ? "macos" : "linux";
}

function gib(bytes) {
  return (bytes / 1073741824).toFixed(1);
}

function formatUptime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}일 ${h}시간`;
  if (h > 0) return `${h}시간 ${m}분`;
  return `${m}분`;
}

export async function loadHostFacts() {
  const kind = platformKind();
  try {
    if (kind === "windows") {
      const r = await exec("powershell", [
        "-NoProfile",
        "-Command",
        "$o=Get-CimInstance Win32_OperatingSystem;$p=Get-CimInstance Win32_Processor|Select-Object -First 1;Write-Output \"$env:COMPUTERNAME|$($o.Caption)|$($o.Version)|$($p.Name)|$($p.NumberOfLogicalProcessors)|$([int]((Get-Date)-$o.LastBootUpTime).TotalSeconds)\"",
      ]);
      if (r.code === 0) {
        const [name, caption, ver, chip, cores, up] = r.stdout.trim().split("|");
        host.name = (name || "").trim();
        host.os = (caption || "Windows").trim();
        host.kernel = ver ? `Windows NT ${ver.trim()}` : "";
        host.chip = (chip || "").trim();
        host.cores = Number(cores) || null;
        if (up) host.uptime = formatUptime(Number(up));
      }
      return;
    }

    if (kind === "macos") {
      const r = await exec("sh", [
        "-c",
        "uname -srn; sw_vers -productVersion 2>/dev/null; sysctl -n machdep.cpu.brand_string hw.ncpu kern.boottime 2>/dev/null",
      ]);
      if (r.code === 0) {
        const lines = r.stdout.trim().split("\n");
        const u = (lines[0] || "").split(/\s+/);
        host.name = (u[1] || "Mac").replace(/\.local$/, "");
        host.kernel = u.length >= 3 ? `${u[0]} ${u[2]}` : "";
        host.os = lines[1] ? `macOS ${lines[1].trim()}` : "macOS";
        host.chip = (lines[2] || "").trim();
        host.cores = Number(lines[3]) || null;
        const boot = (lines[4] || "").match(/sec = (\d+)/);
        if (boot) host.uptime = formatUptime(Date.now() / 1000 - Number(boot[1]));
      }
      return;
    }

    const r = await exec("sh", [
      "-c",
      "uname -srn; . /etc/os-release 2>/dev/null && printf '%s\\n' \"$PRETTY_NAME\"; grep -m1 'model name' /proc/cpuinfo | cut -d: -f2-; nproc 2>/dev/null; cut -d' ' -f1 /proc/uptime",
    ]);
    if (r.code === 0) {
      const lines = r.stdout.trim().split("\n");
      const u = (lines[0] || "").split(/\s+/);
      host.name = u[1] || "linux";
      host.kernel = u.length >= 3 ? `${u[0]} ${u[2]}` : "";
      host.os = (lines[1] || "Linux").trim();
      host.chip = (lines[2] || "").trim().replace(/\s+/g, " ");
      host.cores = Number(lines[3]) || null;
      if (lines[4]) host.uptime = formatUptime(Number(lines[4]));
    }
  } catch {}
}

function parseCpuLine(line) {
  const parts = (line || "").trim().split(/\s+/).slice(1).map(Number);
  if (parts.length < 4 || parts.some(Number.isNaN)) return null;
  const total = parts.reduce((a, b) => a + b, 0);
  const idle = (parts[3] || 0) + (parts[4] || 0);
  return { total, busy: total - idle };
}

export class Sampler {
  constructor() {
    this.prevCpu = null;
  }

  async sample() {
    const kind = platformKind();
    try {
      if (kind === "windows") {
        const r = await exec("powershell", [
          "-NoProfile",
          "-Command",
          "$o=Get-CimInstance Win32_OperatingSystem;$c=(Get-CimInstance Win32_Processor|Measure-Object -Property LoadPercentage -Average).Average;Write-Output \"$c|$($o.TotalVisibleMemorySize)|$($o.FreePhysicalMemory)\"",
        ]);
        if (r.code === 0) {
          const [cpu, total, free] = r.stdout.trim().split("|").map(Number);
          if (!Number.isNaN(cpu)) host.cpu = Math.min(100, Math.max(0, Math.round(cpu)));
          if (total > 0 && !Number.isNaN(free)) {
            host.memTotal = gib(total * 1024);
            host.memUsed = gib(Math.max(0, total - free) * 1024);
          }
        }
        return;
      }

      if (kind === "macos") {
        const r = await exec("sh", [
          "-c",
          "ps -A -o %cpu | awk '{s+=$1} END {print s}'; sysctl -n hw.ncpu hw.memsize vm.loadavg 2>/dev/null; echo '---'; vm_stat 2>/dev/null",
        ]);
        if (r.code === 0) {
          const [head, vm] = r.stdout.split("---");
          const l = (head || "").trim().split("\n");
          const sum = parseFloat(l[0] || "0");
          const ncpu = parseInt(l[1] || "1", 10) || 1;
          const mem = parseFloat(l[2] || "0");
          if (!Number.isNaN(sum)) host.cpu = Math.min(100, Math.max(0, Math.round(sum / ncpu)));
          if (mem > 0) host.memTotal = gib(mem);
          if (l[3]) host.load = l[3].replace(/[{}]/g, "").trim();
          if (vm) {
            const ps = vm.match(/page size of (\d+) bytes/);
            const page = ps ? Number(ps[1]) : 16384;
            const grab = (k) => Number(vm.match(new RegExp(`${k}:\\s+(\\d+)`))?.[1] ?? 0);
            const used = grab("Pages active") + grab("Pages wired down") + grab("Pages occupied by compressor");
            if (used > 0) host.memUsed = gib(used * page);
          }
        }
        return;
      }

      let [stat, mem, load] = await Promise.all([
        readTextFile("/proc/stat").catch(() => null),
        readTextFile("/proc/meminfo").catch(() => null),
        readTextFile("/proc/loadavg").catch(() => null),
      ]);
      // /proc files report size 0, so some readers return nothing: ask the shell.
      if (!stat || !mem) {
        const r = await exec("sh", [
          "-c",
          "head -n 1 /proc/stat; echo '---'; grep -E '^(MemTotal|MemAvailable):' /proc/meminfo; echo '---'; cat /proc/loadavg",
        ]);
        if (r.code === 0) [stat, mem, load] = r.stdout.split("---").map((x) => x.trim());
      }
      const cur = parseCpuLine((stat || "").split("\n")[0]);
      if (cur && this.prevCpu) {
        const dt = cur.total - this.prevCpu.total;
        const db = cur.busy - this.prevCpu.busy;
        if (dt > 0) host.cpu = Math.min(100, Math.max(0, Math.round((db / dt) * 100)));
      }
      if (cur) this.prevCpu = cur;
      const total = Number(mem?.match(/MemTotal:\s+(\d+)/)?.[1] ?? 0);
      const avail = Number(mem?.match(/MemAvailable:\s+(\d+)/)?.[1] ?? 0);
      if (total > 0) {
        host.memTotal = gib(total * 1024);
        host.memUsed = gib(Math.max(0, total - avail) * 1024);
      }
      if (load) host.load = load.trim().split(/\s+/).slice(0, 3).join(" ");
    } catch {}
  }
}
