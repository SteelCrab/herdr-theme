import { svg, image } from "gpui-kit";
import { home, layout, run, theme } from "herdr";

// GNOME Shell Top Bar & Ubuntu Dock palette (always dark, like real GNOME Shell)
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
  const color = space?.active ? SHELL.orange : TILE_PALETTE[hash % TILE_PALETTE.length];
  return { mark, color };
}

export function statusColor(status, t = theme()) {
  if (status === "blocked") return t.blocked || SHELL.red;
  if (status === "working") return t.working || SHELL.orange;
  if (status === "done") return t.done || SHELL.green;
  return t.dim || SHELL.dim;
}
