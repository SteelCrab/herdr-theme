import { svg, image } from "gpui-kit";
import {
  appHome,
  home,
  layout,
  run,
  theme,
  shared,
  setShared,
  checking,
  readTextFile,
  writeTextFile,
} from "herdr";

export const RAIL_WIDTH = 60;
export const EXPANDED_WIDTH = 264;
export const WIDE_WIDTH = 328;
export const EXPAND_THRESHOLD = 148;

export const LINUX_THEMES = [
  { id: "ubuntu-yaru", label: "Yaru 다크 (오베르진)", light: false, swatch: "#2c001e" },
  { id: "ubuntu-yaru-dark-slate", label: "Yaru 다크 (슬레이트)", light: false, swatch: "#1d1d20" },
  { id: "ubuntu-yaru-light", label: "Yaru 라이트 (밝은 GTK)", light: true, swatch: "#f6f3f6" },
  { id: "gnome-adwaita-light", label: "GNOME Adwaita 라이트", light: true, swatch: "#ffffff" },
];

export const SHELL = {
  bar: "#120f14",
  dock: "#171219",
  border: "#2d2431",
  pill: "#231c27",
  pillHover: "#302736",
  pillActive: "#3b2e42",
  text: "#f5f3f4",
  muted: "#c2bcc6",
  dim: "#8d8593",
  orange: "#e95420",
  orangeSoft: "#e954202e",
  aubergine: "#77216f",
  green: "#2ec27e",
  red: "#f66151",
  yellow: "#f5c211",
};

const TILE_PALETTE = [
  "#e95420",
  "#77216f",
  "#3584e4",
  "#26a269",
  "#9141ac",
  "#00839c",
  "#c64600",
];

export function isLightTheme(t = theme()) {
  const hex = (t?.background || "#221320").replace("#", "");
  if (hex.length < 6) return false;
  const rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = rgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const lum = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  return lum > 0.42;
}

export function shellPalette(t = theme()) {
  const light = isLightTheme(t);
  const accent = t?.accent || "#e95420";
  if (!light) {
    return {
      light: false,
      bar: "#120f14",
      dock: "#171219",
      border: "#2d2431",
      pill: "#231c27",
      pillHover: "#302736",
      tile: "#221a28",
      tileActive: "#2f2133",
      tileHover: "#35283d",
      tileBorder: "#ffffff14",
      text: "#f5f3f4",
      muted: "#c2bcc6",
      dim: "#8d8593",
      accent,
      orange: "#e95420",
      orangeSoft: "#e954202e",
      aubergine: "#77216f",
      green: "#2ec27e",
      red: "#f66151",
      yellow: "#f5c211",
    };
  }
  return {
    light: true,
    bar: t.chrome || "#efeaf0",
    dock: t.surface || "#f5f2f5",
    border: t.border || "#cfc7d2",
    pill: t.raised || "#e5dfe7",
    pillHover: t.hover || "#dad2dd",
    tile: "#ffffff",
    tileActive: t.selected || "#fbe1d6",
    tileHover: t.hover || "#e3dce6",
    tileBorder: t.border || "#cfc7d2",
    text: t.foreground || "#221d24",
    muted: t.muted || "#514955",
    dim: t.dim || "#7a7180",
    accent,
    orange: "#e95420",
    orangeSoft: "#e9542022",
    aubergine: "#77216f",
    green: "#26a269",
    red: "#c01c28",
    yellow: "#b58300",
  };
}

async function syncAppearance(wantLight) {
  if (checking()) return;
  const base = appHome();
  if (!base) return;
  const sep = base.includes("\\") ? "\\" : "/";
  const path = `${base}${sep}settings.json`;
  try {
    const raw = await readTextFile(path);
    const obj = raw ? JSON.parse(raw) : {};
    const want = wantLight ? "light" : "dark";
    if (obj.appearance === want) return;
    obj.appearance = want;
    await writeTextFile(path, JSON.stringify(obj, null, 2) + "\n", raw);
  } catch {}
}

export function applyLinuxTheme(name) {
  const meta = LINUX_THEMES.find((x) => x.id === name);
  const wantLight = meta ? meta.light : name.includes("light");
  if (!checking()) {
    setShared(wantLight ? "linux.theme.light" : "linux.theme.dark", name);
    setShared("linux.theme.current", name);
  }
  run("app.theme", { name });
  syncAppearance(wantLight);
}

export function toggleLightDarkTheme(t = theme()) {
  const currentlyLight = isLightTheme(t);
  const next = currentlyLight
    ? shared("linux.theme.dark") || "ubuntu-yaru"
    : shared("linux.theme.light") || "ubuntu-yaru-light";
  applyLinuxTheme(String(next));
}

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

export function userName() {
  const h = home() || "";
  const parts = h.split(/[/\\]/).filter(Boolean);
  return parts[parts.length - 1] || "ubuntu";
}

export function programGraphic(program, size, color) {
  if (program?.icon) {
    return program.tint
      ? svg(program.icon).size(size).flex_none().text_color(color)
      : image(program.icon).w(size).h(size).flex_none();
  }
  return svg("mods/linux/icons/terminal.svg").size(size).flex_none().text_color(color);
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
  const isPath = /^[~/]|^[A-Za-z]:\\/.test((lead.title ?? "").replace(/^[^\p{L}\p{N}~/]+/u, ""));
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
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      const hit = findNode(child, id);
      if (hit) return hit;
    }
  }
  return null;
}

export function sidebarWidth() {
  const sb = findNode(layout(), "sidebar");
  if (!sb || sb.hidden) return 0;
  return Number(sb.size?.px) || RAIL_WIDTH;
}

export function isSidebarExpanded(measuredWidth = null) {
  const w = typeof measuredWidth === "number" && measuredWidth > 0 ? measuredWidth : sidebarWidth();
  return w >= EXPAND_THRESHOLD;
}

export function setSidebarWidth(px) {
  const sb = findNode(layout(), "sidebar");
  if (!sb) return;
  if (sb.hidden) run("layout.show", { id: "sidebar" });
  if (!checking() && px >= EXPAND_THRESHOLD) {
    setShared("linux.sidebar.expanded_px", px);
  }
  run("layout.resize", { id: "sidebar", px });
}

export function toggleSidebarExpand() {
  const sb = findNode(layout(), "sidebar");
  if (!sb) return;
  const cur = Number(sb.size?.px) || RAIL_WIDTH;
  const saved = Number(shared("linux.sidebar.expanded_px"));
  const targetExpanded = saved >= EXPAND_THRESHOLD ? saved : EXPANDED_WIDTH;

  if (sb.hidden) {
    run("layout.show", { id: "sidebar" });
    run("layout.resize", { id: "sidebar", px: targetExpanded });
    return;
  }

  if (cur >= EXPAND_THRESHOLD) {
    if (!checking()) setShared("linux.sidebar.expanded_px", cur);
    run("layout.resize", { id: "sidebar", px: RAIL_WIDTH });
  } else {
    run("layout.resize", { id: "sidebar", px: targetExpanded });
  }
}

export function activeSidePanel() {
  const root = layout();
  const panel = findNode(root, "panel");
  if (!panel || panel.hidden) return null;
  const body = findNode(panel, "panel-body");
  return body?.active ?? "files";
}

export function toggleSidePanel(which) {
  const cur = activeSidePanel();
  if (cur === which) {
    run("layout.hide", { id: "panel" });
  } else {
    run("layout.select", { stack: "panel-body", child: which });
    run("layout.show", { id: "panel" });
  }
}

export function spaceTileMeta(space, index = 0) {
  const raw = (space?.name ?? "").trim();
  let mark = "~";
  if (raw && raw !== "~") {
    const chars = [...raw];
    const first = chars.find((c) => /\p{Extended_Pictographic}|\p{L}|\p{N}/u.test(c)) ?? chars[0];
    mark = first.toUpperCase();
  }
  let hash = index * 17;
  for (let i = 0; i < raw.length; i++) hash = (hash * 31 + raw.charCodeAt(i)) >>> 0;
  const color = space?.active ? "#e95420" : TILE_PALETTE[hash % TILE_PALETTE.length];
  return { mark, color };
}

export function statusColor(status, t = theme()) {
  if (status === "blocked") return t.blocked || SHELL.red;
  if (status === "working") return t.working || SHELL.orange;
  if (status === "done") return t.done || SHELL.green;
  return t.dim || SHELL.dim;
}
