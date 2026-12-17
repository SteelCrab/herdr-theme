import { div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, props, spaces, theme } from "herdr";
import { SPACE_COLORS, glass, pickedColor, setSpaceColor, spaceTile } from "./helpers.js";
import { MOD_ICON, SPACE_ICONS, autoIcon, pickedIcon, setSpaceIcon } from "./projects.js";

// Picker size, shared with its opener (menus.js) so the popup fits it.
export const PICKER_COLS = 5;
const CELL_W = 58;
const TILE = 40;
const GAP_X = 8;
const GAP_Y = 10;
const ROW_H = TILE + 4 + 15;
const PAD = 14;
const HEAD_H = 24;
const GAP = 12;
const LABEL_H = 16;
const RING = 24; // a color swatch with room for its selection ring
const DOT = 18;
const INNER_W = PICKER_COLS * CELL_W + (PICKER_COLS - 1) * GAP_X;
const ICON_ROWS = Math.ceil(SPACE_ICONS.length / PICKER_COLS);
const GRID_H = ICON_ROWS * (ROW_H + GAP_Y) - GAP_Y;

export const PICKER_W = PAD * 2 + INNER_W + 2;
export const PICKER_H = PAD * 2 + HEAD_H + GAP + GRID_H + GAP + 1 + GAP + LABEL_H + 8 + RING + 2;

function colorName(tile) {
  return SPACE_COLORS.find((c) => c.tile[1] === tile.to)?.label ?? "";
}

// Picks a space's icon (SPACE_ICONS) and color (SPACE_COLORS). Tiles show the
// space's color, the current icon ringed in the accent color; "자동" shows the
// detected icon. A pick applies at once and the picker stays open, so both
// can change in one go; 완료, Esc or a click outside closes it.
export default class SpaceIconPicker {
  render(cx) {
    const t = theme();
    const g = glass();
    const all = spaces();
    const space = all.find((s) => s.id === props()?.space) ?? all.find((s) => s.active);
    if (!space) return div();
    const tile = spaceTile(space).to;
    const current = pickedIcon(space.id) ?? "auto";
    const color = pickedColor(space.id) ?? "auto";
    const autoTile = spaceTile(space, { auto: true });
    const close = () => {
      const ov = props()?.overlay;
      if (ov) closeOverlay(ov);
    };

    const cell = (icon) => {
      const on = icon.id === current;
      const path = icon.id === "auto" ? autoIcon(space, cx, this) : MOD_ICON(icon.id);
      return v_flex()
        .id(`si-${icon.id}`)
        .w(CELL_W)
        .flex_none()
        .gap(4)
        .items_center()
        .cursor_pointer()
        .tooltip(icon.id === "auto" ? "프로젝트에 맞는 아이콘을 자동으로 고릅니다" : icon.label)
        .on_click(() => setSpaceIcon(space.id, icon.id))
        .child(
          div()
            .relative()
            .w(TILE)
            .h(TILE)
            .rounded(11)
            .bg(tile)
            .border_2()
            .border_color(on ? t.accent : "#ffffff40")
            .hover((s) => s.border_color(on ? t.accent : "#ffffffb3"))
            .flex()
            .items_center()
            .justify_center()
            .child(div().absolute().top_0().left_0().right_0().h(TILE / 2).rounded_t(10).bg("#ffffff24"))
            .child(svg(path).size(20).text_color("#ffffff")),
        )
        .child(
          div()
            .text_size(11)
            .text_color(on ? t.accent : t.muted)
            .when(on, (d) => d.font_semibold())
            .child(icon.label),
        );
    };

    // A round swatch with a sheen, ringed in the text color when chosen.
    const swatch = (id, deep, tip, mark) => {
      const on = id === color;
      return div()
        .id(`sc-${id}`)
        .flex_none()
        .size(RING)
        .rounded_full()
        .border_2()
        .border_color(on ? t.foreground : "#00000000")
        .hover((s) => s.border_color(on ? t.foreground : t.border))
        .flex()
        .items_center()
        .justify_center()
        .cursor_pointer()
        .tooltip(tip)
        .on_click(() => setSpaceColor(space.id, id))
        .child(
          div()
            .relative()
            .size(DOT)
            .rounded_full()
            .overflow_hidden()
            .bg(deep)
            .border_1()
            .border_color("#0000001f")
            .flex()
            .items_center()
            .justify_center()
            .child(div().absolute().top_0().left_0().right_0().h(DOT / 2).bg("#ffffff2e"))
            .when(Boolean(mark), (d) => d.child(div().text_size(9).font_bold().text_color("#ffffff").child(mark))),
        );
    };

    const rows = [];
    for (let i = 0; i < SPACE_ICONS.length; i += PICKER_COLS) {
      rows.push(h_flex().gap(GAP_X).children(SPACE_ICONS.slice(i, i + PICKER_COLS).map(cell)));
    }
    const shownName = color === "auto" ? `자동 (${colorName(autoTile)})` : colorName({ to: tile });

    return v_flex()
      .id("mac-space-icon-picker")
      .size_full()
      .p(PAD)
      .gap(GAP)
      .rounded(18)
      .bg(g.menu)
      .border_1()
      .border_color(g.menuRing)
      .shadow_xl()
      .text_color(t.foreground)
      .child(
        h_flex()
          .h(HEAD_H)
          .gap(8)
          .items_center()
          .child(div().flex_none().text_size(13).font_semibold().child("아이콘과 색상"))
          .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.dim).child(space.name))
          .child(
            div()
              .id("si-done")
              .flex_none()
              .h(22)
              .px(11)
              .rounded_full()
              .bg(t.accent)
              .flex()
              .items_center()
              .cursor_pointer()
              .text_size(12)
              .font_semibold()
              .text_color("#ffffff")
              .on_click(close)
              .child("완료"),
          ),
      )
      .child(v_flex().gap(GAP_Y).children(rows))
      .child(div().h(1).w_full().bg(t.border))
      .child(
        v_flex()
          .gap(8)
          .child(
            h_flex()
              .h(LABEL_H)
              .gap(6)
              .items_center()
              .child(div().text_size(12).font_semibold().child("색상"))
              .child(div().text_size(12).text_color(t.dim).child(shownName)),
          )
          .child(
            h_flex()
              .w_full()
              .justify_between()
              .items_center()
              .child(swatch("auto", autoTile.to, "자동: 스페이스 이름으로 색을 정합니다", "A"))
              .children(SPACE_COLORS.map((c) => swatch(c.id, c.tile[1], c.label))),
          ),
      );
  }
}
