import { checking, exec, home, panes, readTextFile, setShared, shared } from "herdr";
import { leadPane } from "./helpers.js";

// A space's icon shows the kind of project it works in, like an app icon.
// The folder is where the space's shown terminal is now (its git repository's
// top folder when it is inside one). A space's `folder` is not used first:
// it is only where new terminals start. The kind comes from a marker file in
// that folder (build.zig → Zig, Cargo.toml → Rust, …); the first marker in
// this list wins. The icons are Herdr's own program icons (`icons/<name>.svg`
// in the app home); they tint like text.
const MARKERS = [
  ["build.zig", "zig"],
  ["Cargo.toml", "cargo"],
  ["go.mod", "go"],
  ["Package.swift", "swift"],
  ["pubspec.yaml", "dart"],
  ["pyproject.toml", "python"],
  ["requirements.txt", "python"],
  ["setup.py", "python"],
  ["Gemfile", "ruby"],
  ["composer.json", "php"],
  ["build.gradle.kts", "gradle"],
  ["build.gradle", "gradle"],
  ["pom.xml", "java"],
  ["deno.json", "deno"],
  ["bun.lock", "bun"],
  ["package.json", "node"],
  ["CMakeLists.txt", "cmake"],
  ["flake.nix", "nix"],
  ["Dockerfile", "docker"],
  ["Containerfile", "podman"],
  ["compose.yaml", "docker"],
  ["compose.yml", "docker"],
  ["docker-compose.yml", "docker"],
  ["docker-compose.yaml", "docker"],
  ["Makefile", "make"],
];

export const MOD_ICON = (name) => `mods/macos/icons/${name}.svg`;

// Icons a person can pick for a space instead (the picker: the tab bar's space
// tile, Mission Control, the 윈도우 menu, `macos.space_icon`). "auto" goes
// back to the detected icon. Picks are kept per space id in `shared`.
export const SPACE_ICONS = [
  { id: "auto", label: "자동" },
  { id: "folder", label: "폴더" },
  { id: "terminal", label: "터미널" },
  { id: "code", label: "코드" },
  { id: "git", label: "Git" },
  { id: "server", label: "서버" },
  { id: "container", label: "컨테이너" },
  { id: "globe", label: "웹" },
  { id: "database", label: "데이터" },
  { id: "book", label: "문서" },
  { id: "rocket", label: "로켓" },
  { id: "bolt", label: "번개" },
  { id: "star", label: "별" },
];
const PICKS_KEY = "macos.space.icons";

// The icon picked for a space, or null when it uses the detected one.
export function pickedIcon(spaceId) {
  const id = shared(PICKS_KEY)?.[spaceId];
  return id && id !== "auto" && SPACE_ICONS.some((icon) => icon.id === id) ? id : null;
}

export function setSpaceIcon(spaceId, id) {
  const picks = { ...(shared(PICKS_KEY) ?? {}) };
  if (!id || id === "auto") delete picks[spaceId];
  else picks[spaceId] = id;
  setShared(PICKS_KEY, picks);
}

// "folder" → icon path, or null when the folder has no marker.
const found = new Map();
// "folder" → a promise that settles when its read is done.
const jobs = new Map();

// Where the space works now: its shown tab's lead terminal, else its folder.
function workFolder(space) {
  const tab = space.tabs?.find((t) => t.active) ?? space.tabs?.[0];
  const lead = tab ? leadPane(panes(), tab.id) : null;
  return lead?.cwd || space.folder || home() || "";
}

// A space's checkout, found the way Herdr's own space menu finds it: "main"
// (a repository's own), "linked" (a worktree) or null (no git). It runs where
// the space runs, so a remote space asks its machine.
export async function checkout(space) {
  const opts = { cwd: workFolder(space), on: space.machine, timeout: 3000 };
  try {
    const [top, common] = await Promise.all([
      exec("git", ["rev-parse", "--show-toplevel"], opts),
      exec("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], opts),
    ]);
    if (top.code !== 0 || common.code !== 0) return null;
    return common.stdout.trim() === `${top.stdout.trim()}/.git` ? "main" : "linked";
  } catch {
    return null;
  }
}

async function detect(dir) {
  let root = dir;
  try {
    const r = await exec("git", ["-C", dir, "rev-parse", "--show-toplevel"], { timeout: 3000 });
    if (r.code === 0 && r.stdout.trim()) root = r.stdout.trim();
  } catch {}
  const hits = await Promise.all(
    MARKERS.map(([file]) => readTextFile(`${root}/${file}`).catch(() => null)),
  );
  const at = hits.findIndex((text) => text !== null);
  return at < 0 ? null : `icons/${MARKERS[at][1]}.svg`;
}

// The icon path for a space: the picked icon, else the detected one.
export function spaceIcon(space, cx, owner) {
  const picked = pickedIcon(space.id);
  return picked ? MOD_ICON(picked) : autoIcon(space, cx, owner);
}

// The detected icon path for a space. A space on another machine shows a
// server. Until its folder is read, and when the folder has no marker, a git
// repository shows a branch and anything else a folder.
// Pass the render's `cx` and the view (`owner`): the folder is read once, and
// each view that asked re-renders once when the answer comes.
export function autoIcon(space, cx, owner) {
  const fallback = space.machine ? MOD_ICON("server") : space.branch ? MOD_ICON("git") : MOD_ICON("folder");
  if (space.machine) return fallback;
  const key = workFolder(space);
  if (!key) return fallback;
  if (found.has(key)) return found.get(key) ?? fallback;
  if (!cx || !owner || checking()) return fallback;

  owner.iconWaits ??= new Set();
  if (owner.iconWaits.has(key)) return fallback;
  owner.iconWaits.add(key);

  const job = jobs.get(key);
  if (job) {
    cx.spawn(async (cx) => {
      await job;
      cx.notify();
    });
    return fallback;
  }
  let done;
  jobs.set(key, new Promise((resolve) => (done = resolve)));
  cx.spawn(async (cx) => {
    let icon = null;
    try {
      icon = await detect(key);
    } catch {}
    found.set(key, icon);
    jobs.delete(key);
    done();
    cx.notify();
  });
  return fallback;
}
