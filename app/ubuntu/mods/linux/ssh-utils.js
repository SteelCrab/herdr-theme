import { exec, hc, home, readTextFile, run, spaces, focused, shared, setShared, checking } from "herdr";

export const SSH_BOOKMARKS_KEY = "linux.ssh.bookmarks.v1";

function joinHome(...parts) {
  const h = home() || "";
  const sep = h.includes("\\") ? "\\" : "/";
  return [h.replace(/[/\\]+$/, ""), ...parts].join(sep);
}

async function resolveIncludeFiles(value) {
  const h = home() || "";
  const sep = h.includes("\\") ? "\\" : "/";
  const rawPaths = (value.match(/"[^"]*"|\S+/g) ?? [])
    .map((p) => p.replace(/^"|"$/g, ""))
    .map((p) => {
      if (p.startsWith("~/") || p.startsWith("~\\")) return `${h}${sep}${p.slice(2)}`;
      if (p.startsWith("/") || /^[a-z]:[\\/]/i.test(p)) return p;
      return joinHome(".ssh", p);
    });

  const files = [];
  for (const p of rawPaths) {
    if (!/[*?[]/.test(p)) {
      files.push(p);
      continue;
    }
    const glob = /^[a-z]:/i.test(p) ? p.replace(/\\/g, "/") : p;
    const r = await exec("sh", [
      "-c",
      'IFS=; for p in "$@"; do for f in $p; do [ -f "$f" ] && printf "%s\\n" "$f"; done; done',
      "sh",
      glob,
    ]).catch(() => null);
    files.push(...(r?.stdout ?? "").split("\n").filter(Boolean));
  }
  return files;
}

export async function loadSshConfigHosts(text = null, hosts = [], depth = 0) {
  if (checking()) return [];
  const content =
    text !== null
      ? text
      : await readTextFile(joinHome(".ssh", "config")).catch(() => null);
  if (!content) return hosts;

  let cur = null;
  for (const raw of content.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = line.match(/^([^\s#=]+)\s*=?\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].trim();
    if (key === "host" || key === "match") {
      const names =
        key === "host"
          ? val
              .split(/\s+/)
              .filter(
                (n) =>
                  n &&
                  !/[*?!]/.test(n) &&
                  !hosts.some((x) => x.alias === n || x.aliases.includes(n)),
              )
          : [];
      cur = names.length
        ? { alias: names[0], aliases: names.slice(1), hostname: null, user: null, port: null }
        : null;
      if (cur) hosts.push(cur);
    } else if (key === "include" && depth < 12) {
      const incFiles = await resolveIncludeFiles(val);
      for (const f of incFiles) {
        const sub = await readTextFile(f).catch(() => null);
        if (sub) await loadSshConfigHosts(sub, hosts, depth + 1);
      }
    } else if (cur && key === "hostname") {
      cur.hostname = val;
    } else if (cur && key === "user") {
      cur.user = val;
    } else if (cur && key === "port") {
      cur.port = val;
    }
  }
  return hosts;
}

export async function loadCoreMachines() {
  if (checking()) return [];
  const r = await hc(["machine", "ls", "--json"]).catch(() => null);
  if (!r || r.code !== 0) return [];
  try {
    return (JSON.parse(r.stdout).machines ?? []).filter((m) => !m.temporary);
  } catch {
    return [];
  }
}

export function readSshBookmarks() {
  const raw = shared(SSH_BOOKMARKS_KEY);
  return Array.isArray(raw) ? raw : [];
}

export function saveSshBookmarks(list) {
  if (checking()) return;
  setShared(SSH_BOOKMARKS_KEY, list);
}

// Tokenize a quick SSH spec like: "ubuntu@10.0.0.5 -p 2222 -i ~/.ssh/my.pem" or "ssh -p 22 user@host"
export function parseSshSpec(spec) {
  const cleaned = (spec || "").trim().replace(/^ssh\s+/i, "");
  if (!cleaned) return null;
  const tokens = (cleaned.match(/"[^"]*"|'[^']*'|\S+/g) ?? []).map((t) =>
    t.replace(/^["']|["']$/g, ""),
  );
  if (!tokens.length) return null;

  // Extract a readable label (the host / user@host token)
  let target = tokens[tokens.length - 1];
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (["-p", "-i", "-J", "-l", "-F", "-o", "-L", "-R", "-D"].includes(tok)) {
      i++;
      continue;
    }
    if (!tok.startsWith("-")) {
      target = tok;
      break;
    }
  }
  return {
    raw: cleaned,
    label: target,
    argv: ["ssh", ...tokens],
  };
}

export function openSshSession(specOrAlias, mode = "tab", customLabel = null) {
  const parsed = parseSshSpec(specOrAlias);
  if (!parsed) return;
  const title = customLabel || `SSH: ${parsed.label}`;
  const activeSpace = spaces().find((s) => s.active);
  const focPane = focused()?.pane;

  if (mode === "split" && focPane) {
    run("pane.split", {
      direction: "right",
      pane: focPane,
      argv: parsed.argv,
    });
    return;
  }

  run("tab.new", {
    space: activeSpace?.id,
    name: title.slice(0, 28),
    argv: parsed.argv,
  });
}

export function selectOrOpenMachine(machineName) {
  const target = machineName || null;
  const allSpaces = spaces();
  const existing =
    allSpaces.find((s) => (s.machine ?? null) === target && s.active) ||
    allSpaces.find((s) => (s.machine ?? null) === target);
  if (existing) {
    run("space.select", { id: existing.id });
  } else {
    run("space.new", { machine: target ?? "" });
  }
}

// `hc machine <subcmd> <target>` in a tab on this computer, for what needs a
// person (a password, a new host key, installing herdr-core there). It runs
// through sh so the tab stays open on the outcome: Herdr closes a terminal
// whose program exits. hc may be missing from the app's PATH (~/.local/bin).
export const MACHINE_SCRIPT = [
  'HC=$(command -v hc || echo "$HOME/.local/bin/hc")',
  '"$HC" machine "$@"',
  "s=$?",
  "echo",
  'if [ "$s" -eq 0 ]; then echo "끝났습니다. 이 탭은 닫아도 됩니다."; else echo "실패했습니다 (종료 코드 $s). 위의 메시지를 확인하세요."; fi',
  'printf "Enter를 누르면 탭을 닫습니다. "',
  "read _",
].join("\n");

export function runInteractiveMachineCmd(subcmd, target) {
  const all = spaces();
  const label = `hc machine ${subcmd} ${target}`;
  const argv = ["sh", "-c", MACHINE_SCRIPT, "sh", subcmd, target];
  // On this computer: a tab in a space on another machine would run there.
  const local = all.find((s) => !s.machine && s.active) ?? all.find((s) => !s.machine);
  if (local) run("tab.new", { space: local.id, name: label.slice(0, 28), argv });
  else run("space.new", { machine: "", name: label.slice(0, 28), argv });
}
