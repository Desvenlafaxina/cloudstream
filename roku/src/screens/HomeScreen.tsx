import { createFlexGrid, fixedFocusStrategy, floatingFocusYStrategy } from "@roku-sdk/flex-grid";
import { createFocusHighlightPlugin } from "@roku-sdk/flex-grid/focus-highlight";
import type { DemoTitle } from "../domain/demo-catalog";
import { demoCatalog } from "../domain/demo-catalog";
import { PosterCard } from "../components/PosterCard";

export interface HomeScreenProps {
  gridFocusId: object;
  restoreRow: number;
  restoreColumn: number;
  onOpen: (item: DemoTitle, row: number, column: number) => void;
}

export function HomeScreen(props: HomeScreenProps) {
  const rows: DemoTitle[][] = [];
  for (let row = 0; row < 5; row += 1) {
    rows.push(demoCatalog.slice(row * 5, row * 5 + 5));
  }

  const grid = createFlexGrid<DemoTitle>({
    numRows: 5,
    numCols: 5,
    cellSize: [220, 330],
    cellSpacing: [26, 28],
    translation: [0, 144],
    width: 1370,
    height: 790,
    focusId: props.gridFocusId,
    declineUnhandledNavigation: true,
    initialFocus: [
      Math.max(0, Math.min(4, props.restoreRow)),
      Math.max(0, Math.min(4, props.restoreColumn)),
    ],
    focus: {
      horizontal: { strategy: fixedFocusStrategy, options: { focusOffset: 12 } },
      vertical: { strategy: floatingFocusYStrategy, options: { focusOffset: 10 } },
    },
    getCellComponent: () => PosterCard,
    plugins: [createFocusHighlightPlugin({ visible: () => true, renderNode: false })],
    onItemSelected: (row, column, item) => {
      if (!item) return false;
      props.onOpen(item, row, column);
      return true;
    },
  });

  grid.updateRows(0, rows);

  return (
    <group>
      <label text="Descubre" color="0xFFFFFFFF" width={1300} height={58} font="font:LargeBoldSystemFont" />
      <label translation={[0, 60]} text="Catálogo de demostración · 25 títulos" color="0x9EA3B5FF" width={1300} height={38} />
      {grid.element}
    </group>
  );
}
