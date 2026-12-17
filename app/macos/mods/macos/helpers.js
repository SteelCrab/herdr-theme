import { div, svg, image } from "gpui-kit";
import {
  appHome,
  checking,
  home,
  keys,
  layout,
  layoutOptions,
  openOverlay,
  readTextFile,
  run,
  setShared,
  settings,
  shared,
  spaces,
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

// Liquid Glass materials (alpha is fine in mod code). The layout blurs the
// desktop behind the window, so bars and the Dock tint that blur: dark glass
// with light text, or light glass with dark text. The tint is strong enough
// to keep text readable over any wallpaper. Menus (`menu`) and large panels
// (`sheet`) sit over terminal text, which is not blurred, so they are opaque:
// any alpha there lets the terminal's text show through.
// The menu bar and the tab strip sit straight on the wallpaper (macOS
// Tahoe): no fill, white words. Every wallpaper gradient is dark at the top,
// in both appearances. The Liquid Glass wallpaper shows the real desktop, so
// anything may be behind the bars: there they keep their glass.
// `on_size_change` reports window pixels, which grow with the UI zoom; the
// sizes a mod draws with do too. Steps compare a width in the mod's own
// pixels: window pixels / zoom.
export function unzoomed(px) {
  return px / (Number(settings()?.zoom) || 1);
}

export function clearBars() {
  return (layoutOptions()?.wallpaper ?? "tahoe") !== "glass";
}
export const CLEAR = {
  text: "#ffffff",
  muted: "#ffffffd1",
  dim: "#ffffffa6",
  hover: "#ffffff2e",
  press: "#ffffff40",
  sep: "#ffffff47",
};

export function glass(dark = isDark()) {
  return dark
    ? {
        bar: "#16161a99",
        text: "#f5f5f7",
        muted: "#d6d6db",
        hover: "#ffffff1f",
        press: "#ffffff33",
        dock: "#2a2a2e8c",
        dockRing: "#ffffff38",
        strip: "#26262ab3",
        stripRing: "#ffffff2e",
        pill: "#ffffff26",
        pillRing: "#ffffff3d",
        // A pill straight on the wallpaper (the active tab of the clear strip).
        raised: "#3a3a3ee6",
        raisedRing: "#ffffff3d",
        sheen: "#ffffff12",
        edge: "#ffffff66",
        menu: "#252528",
        menuRing: "#ffffff2b",
        sheet: "#1e1e21",
        tile: "#ffffff17",
        tileRing: "#ffffff24",
        sep: "#ffffff1f",
        dot: "#e5e5ea",
        idleLight: "#4b4b4f",
        idleRing: "#3e3e42",
      }
    : {
        bar: "#ffffff8c",
        text: "#1d1d1f",
        muted: "#3a3a3c",
        hover: "#00000014",
        press: "#00000024",
        dock: "#ffffff73",
        dockRing: "#ffffffbf",
        strip: "#ffffffa6",
        stripRing: "#ffffffcc",
        pill: "#ffffffeb",
        pillRing: "#ffffff",
        raised: "#ffffffeb",
        raisedRing: "#ffffff",
        sheen: "#ffffff38",
        edge: "#ffffff",
        menu: "#f7f7f9",
        menuRing: "#0000001a",
        sheet: "#f4f4f7",
        tile: "#ffffffb3",
        tileRing: "#ffffffe6",
        sep: "#0000001a",
        dot: "#3a3a3c",
        idleLight: "#d1d1d6",
        idleRing: "#bcbcc2",
      };
}

// The light on a Liquid Glass surface: a soft sheen over its top half and a
// bright specular line along its top edge. Give it the surface's corner
// radius and height. The surface must be `relative()`. Add these before the
// content, so the content draws over them.
export function glassLight(g, radius, height) {
  return [
    div().absolute().top_0().left_0().right_0().h(Math.round(height / 2)).rounded_t(radius).bg(g.sheen),
    div().absolute().top_0().left(radius).right(radius).h(1).bg(g.edge),
  ];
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

// Space tile colors, [light, deep] like app icons. The first eight are handed
// out by name (AUTO_COLORS); a space can also pick any of them (icon picker).
const SPACE_COLOR_LIST = [
  { id: "blue", label: "파랑", tile: ["#5ac8fa", "#007aff"] },
  { id: "orange", label: "주황", tile: ["#ff9f0a", "#ff6b00"] },
  { id: "purple", label: "보라", tile: ["#bf5af2", "#7d3cc8"] },
  { id: "green", label: "초록", tile: ["#30d158", "#1f9d43"] },
  { id: "pink", label: "분홍", tile: ["#ff6482", "#e5304f"] },
  { id: "sky", label: "하늘", tile: ["#64d2ff", "#1c8adb"] },
  { id: "yellow", label: "노랑", tile: ["#ffd60a", "#e0a800"] },
  { id: "brown", label: "갈색", tile: ["#a2845e", "#7a5c3a"] },
  { id: "red", label: "빨강", tile: ["#ff6961", "#d70015"] },
  { id: "indigo", label: "남색", tile: ["#7d7aff", "#3634a3"] },
  { id: "teal", label: "청록", tile: ["#66d4cf", "#0c8a83"] },
  { id: "graphite", label: "회색", tile: ["#8e8e93", "#48484a"] },
];
const AUTO_COLORS = 8;
// The order the picker shows them in: around the color wheel, then neutrals.
export const SPACE_COLORS = ["red", "orange", "yellow", "green", "teal", "sky", "blue", "indigo", "purple", "pink", "brown", "graphite"]
  .map((id) => SPACE_COLOR_LIST.find((c) => c.id === id));

const COLOR_PICKS_KEY = "macos.space.colors";

function colorPicks() {
  const raw = shared(COLOR_PICKS_KEY);
  return raw && typeof raw === "object" ? raw : {};
}

// The color a space picked, or null when it takes one by name.
export function pickedColor(spaceId) {
  const id = colorPicks()[spaceId];
  return SPACE_COLOR_LIST.some((c) => c.id === id) ? id : null;
}

// "auto" (or null) gives the space back its color by name.
export function setSpaceColor(spaceId, id) {
  if (checking() || !spaceId) return;
  const picks = { ...colorPicks() };
  if (!id || id === "auto") delete picks[spaceId];
  else picks[spaceId] = id;
  setShared(COLOR_PICKS_KEY, picks);
}

function nameHash(name) {
  const raw = (name ?? "").trim();
  let hash = 0;
  for (let i = 0; i < raw.length; i++) hash = (hash * 31 + raw.charCodeAt(i)) >>> 0;
  return hash;
}

// A space's tile colors: the one it picked, else one by name. Up to eight
// spaces never share a by-name color: in space order, a space whose color is
// taken (by an earlier space or by any pick) gets the next free one. With
// `auto`, the space's own pick is ignored (the picker's "자동" swatch).
// The icon comes from `spaceIcon`.
export function spaceTile(space, { auto = false } = {}) {
  const picks = colorPicks();
  const own = !auto && SPACE_COLOR_LIST.find((c) => c.id === picks[space?.id]);
  if (own) return { from: own.tile[0], to: own.tile[1] };
  const n = AUTO_COLORS;
  const picked = (s) => s.id !== space?.id && SPACE_COLOR_LIST.some((c) => c.id === picks[s.id]);
  const used = new Set();
  for (const s of spaces()) {
    const i = picked(s) ? SPACE_COLOR_LIST.findIndex((c) => c.id === picks[s.id]) : -1;
    if (i >= 0 && i < n) used.add(i);
  }
  let pick = nameHash(space?.name) % n;
  for (const s of spaces()) {
    if (picked(s)) continue;
    let i = nameHash(s.name) % n;
    for (let k = 0; k < n && used.has(i); k++) i = (i + 1) % n;
    used.add(i);
    if (s.id === space?.id) {
      pick = i;
      break;
    }
  }
  const [from, to] = SPACE_COLOR_LIST[pick].tile;
  return { from, to };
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
