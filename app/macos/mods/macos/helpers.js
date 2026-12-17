import { svg, image } from "gpui-kit";
import {
  appHome,
  checking,
  home,
  keys,
  layout,
  openOverlay,
  readTextFile,
  run,
  settings,
  theme,
  writeTextFile,
} from "herdr";

// Dark Mode switch: settings.json `appearance` picks the light or dark half of
// the layout's theme pair, everywhere in the app (like macOS's own switch).
export async function setAppearance(dark) {
  if (checking()) return;
  const path = `${appHome()}/settings.json`;
  try {
    const raw = await readTextFile(path);
    const obj = raw ? JSON.parse(raw) : {};
    const want = dark ? "dark" : "light";
    if (obj.appearance === want) return;
    obj.appearance = want;
    await writeTextFile(path, JSON.stringify(obj, null, 2) + "\n", raw);
  } catch {}
}

export const ICON = (name) => `mods/macos/icons/${name}.svg`;

// Traffic-light colors from macOS window chrome.
export const LIGHTS = {
  close: "#ff5f57",
  closeRing: "#e0443e",
  min: "#febc2e",
  minRing: "#dea123",
  zoom: "#28c840",
  zoomRing: "#1aab29",
  glyph: "#4d0000",
};

export function isDark() {
  return settings()?.dark !== false;
}

// Frosted-glass surfaces over the wallpaper (alpha is fine in mod code).
export function glass(dark = isDark()) {
  return dark
    ? {
        bar: "#1c1c1ed1",
        text: "#f5f5f7",
        muted: "#d6d6db",
        hover: "#ffffff24",
        press: "#ffffff38",
        dock: "#2a2a2cb8",
        dockRing: "#ffffff2e",
        strip: "#262628d9",
        stripRing: "#ffffff1f",
        menu: "#2a2a2cf2",
        menuRing: "#ffffff26",
        sep: "#ffffff1f",
        dot: "#e5e5ea",
        idleLight: "#4b4b4f",
        idleRing: "#3e3e42",
      }
    : {
        bar: "#f6f6f8c7",
        text: "#1d1d1f",
        muted: "#3a3a3c",
        hover: "#0000001a",
        press: "#0000002b",
        dock: "#f4f4f7b0",
        dockRing: "#ffffff99",
        strip: "#f7f7f9d9",
        stripRing: "#00000014",
        menu: "#f6f6f8f5",
        menuRing: "#0000001f",
        sep: "#0000001a",
        dot: "#3a3a3c",
        idleLight: "#d1d1d6",
        idleRing: "#bcbcc2",
      };
}

// Stop a press from reaching a `window_drag` block or the window behind.
export function own(el) {
  return el
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .on_mouse_down("right", (_e, cx) => cx.stop_propagation());
}

export function shortPath(cwd) {
  if (!cwd) return "";
  const h = home();
  if (!h) return cwd;
  if (cwd === h) return "~";
  if (cwd.startsWith(h + "/") || cwd.startsWith(h + "\\")) {
    return "~" + cwd.slice(h.length).replace(/\\/g, "/");
  }
  return cwd;
}

export function baseName(cwd) {
  const p = shortPath(cwd);
  if (!p || p === "~") return p || "";
  const parts = p.split("/").filter(Boolean);
  return parts[parts.length - 1] || p;
}

export function userName() {
  const parts = (home() || "").split(/[/\\]/).filter(Boolean);
  return parts[parts.length - 1] || "user";
}

export function programGraphic(program, size, color) {
  if (program?.icon) {
    return program.tint
      ? svg(program.icon).size(size).flex_none().text_color(color)
      : image(program.icon).w(size).h(size).flex_none();
  }
  return svg(ICON("terminal")).size(size).flex_none().text_color(color);
}

export function leadPane(allPanes, tabId) {
  const mine = allPanes.filter((p) => p.tab === tabId);
  return mine.find((p) => p.focused) ?? mine.find((p) => p.program?.agent) ?? mine[0];
}

const cleanTitle = (s) =>
  (s ?? "")
    .replace(/^[^\p{L}\p{N}\p{Ps}\p{Pi}]+/u, "")
    .replace(/^\[ [!.] \] /, "")
    .trim();

export function tabLabel(tab, lead) {
  const prog = lead?.program?.name;
  const base = tab.named ? tab.name : prog ?? "Terminal";
  if (!lead?.program?.agent) return base;
  const live = cleanTitle(lead.title);
  const raw = (lead.title ?? "").replace(/^[^\p{L}\p{N}~/]+/u, "");
  const isPath = /^[~/]|^[A-Za-z]:\\/.test(raw);
  const telling =
    live &&
    live !== lead.terminal &&
    live !== prog &&
    !isPath &&
    !live.includes("@") &&
    live.toLowerCase() !== lead.program.key;
  return (tab.name === prog || !tab.named) && telling ? live : base;
}

export function findNode(node, id) {
  if (!node || typeof node !== "object") return null;
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const hit = findNode(child, id);
    if (hit) return hit;
  }
  return null;
}

export function activeSidePanel() {
  const panel = findNode(layout(), "panel");
  if (!panel || panel.hidden) return null;
  return findNode(panel, "panel-body")?.active ?? "files";
}

export function toggleSidePanel(which) {
  if (activeSidePanel() === which) {
    run("layout.hide", { id: "panel" });
  } else {
    run("layout.select", { stack: "panel-body", child: which });
    run("layout.show", { id: "panel" });
  }
}

export function dockShown() {
  const d = findNode(layout(), "dock");
  return Boolean(d && !d.hidden);
}

// Space tiles get a stable color from their name, like app icons.
const TILE_COLORS = [
  ["#5ac8fa", "#007aff"],
  ["#ff9f0a", "#ff6b00"],
  ["#bf5af2", "#7d3cc8"],
  ["#30d158", "#1f9d43"],
  ["#ff6482", "#e5304f"],
  ["#64d2ff", "#1c8adb"],
  ["#ffd60a", "#e0a800"],
  ["#a2845e", "#7a5c3a"],
];

export function spaceTile(space, index = 0) {
  const raw = (space?.name ?? "").trim();
  let mark = "~";
  if (raw && raw !== "~") {
    const chars = [...raw];
    const first =
      chars.find((c) => /\p{Extended_Pictographic}|\p{L}|\p{N}/u.test(c)) ?? chars[0];
    mark = first.toUpperCase();
  }
  let hash = index * 17;
  for (let i = 0; i < raw.length; i++) hash = (hash * 31 + raw.charCodeAt(i)) >>> 0;
  const [from, to] = TILE_COLORS[hash % TILE_COLORS.length];
  return { mark, from, to };
}

export function statusColor(status, t = theme()) {
  if (status === "blocked") return t.blocked;
  if (status === "working") return t.working;
  if (status === "done") return t.done;
  return t.dim;
}

export function statusWord(status) {
  if (status === "blocked") return "입력 필요";
  if (status === "working") return "작업 중";
  if (status === "done") return "완료";
  return "대기";
}

export function since(ms) {
  if (!ms) return "";
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return "방금";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}분 전`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}시간 전`;
  return `${Math.round(h / 24)}일 전`;
}

const DAYS = ["일", "월", "화", "수", "목", "금", "토"];

// "12월 17일 (목) 오후 4:32", the Korean macOS menu-bar clock.
export function menuClock(now = new Date()) {
  const h = now.getHours();
  const ampm = h < 12 ? "오전" : "오후";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `${now.getMonth() + 1}월 ${now.getDate()}일 (${DAYS[now.getDay()]}) ${ampm} ${h12}:${mm}`;
}

export function weekday(now = new Date()) {
  return `${DAYS[now.getDay()]}요일`;
}

// The key bound to an action, drawn with macOS modifier glyphs ("⌃⇧T").
const GLYPH = { ctrl: "⌃", control: "⌃", shift: "⇧", alt: "⌥", option: "⌥", cmd: "⌘", super: "⌘", secondary: "⌘" };
const KEYNAME = {
  enter: "↩", escape: "⎋", tab: "⇥", space: "Space", backspace: "⌫", delete: "⌦",
  left: "←", right: "→", up: "↑", down: "↓", pageup: "⇞", pagedown: "⇟",
};

export function keyHint(action) {
  let all;
  try {
    all = keys() ?? [];
  } catch {
    return "";
  }
  const hit =
    all.find((k) => k.action === action && k.section === "global") ??
    all.find((k) => k.action === action);
  if (!hit?.keys) return "";
  const chord = hit.keys.split(" ")[0];
  const parts = chord.split("-");
  const key = parts.pop();
  const mods = parts.map((m) => GLYPH[m] ?? "").join("");
  const name = KEYNAME[key] ?? (key.length === 1 ? key.toUpperCase() : key.toUpperCase());
  return mods + name;
}

// Opens one of this mod's overlays.
export function openRole(role, spec = {}) {
  return openOverlay({ mod: "macos", frame: "none", ...spec, props: { role, ...(spec.props ?? {}) } });
}

// Live host facts shared by the menu bar, About and Control Center (no host calls at load).
export const host = {
  cpu: null,
  memUsed: null,
  memTotal: null,
  load: null,
  os: "",
  kernel: "",
  name: "",
  chip: "",
  cores: null,
  uptime: "",
};
