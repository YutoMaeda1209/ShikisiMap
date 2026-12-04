import SearchIcon from "@mui/icons-material/Search";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import InputAdornment from "@mui/material/InputAdornment";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { useEffect, useState } from "react";
import { List, useListRef, type RowComponentProps } from "react-window";
import type { Spot } from "../../lib/api";
import { useLocationSelection } from "../spots/locationSelectionContext";
import { useMapData, type VisitFilter } from "../spots/mapDataContext";
import SpotCard from "../spots/SpotCard";
import { useVisits } from "../visits/visitsContext";

type RowProps = {
  spots: Spot[];
  selectedId: string | null;
  onSelect: (spotId: string) => void;
  onMeasure: (height: number) => void;
};

// Every card has the same rows, so one height fits all of them. A list that
// measured each row would have to guess the rows it has not shown yet, and
// would scroll to the wrong place for a spot far down the list.
function SpotRow({ index, style, ariaAttributes, spots, selectedId, onSelect, onMeasure }: RowComponentProps<RowProps>) {
  const spot = spots[index];
  return (
    <Box style={style} {...ariaAttributes}>
      <Box
        ref={(element: HTMLDivElement | null) => {
          if (!element) return;
          const observer = new ResizeObserver(() => onMeasure(element.offsetHeight));
          observer.observe(element);
          return () => observer.disconnect();
        }}
        sx={{ px: 2, pb: 1.5 }}
      >
        <SpotCard spot={spot} selected={spot.id === selectedId} onSelect={() => onSelect(spot.id)} />
      </Box>
    </Box>
  );
}

type SpotListProps = {
  /** Called after a spot of the list was selected. */
  onSelect?: (spotId: string) => void;
};

// The search, the visit filter and the list of spots.
function SpotList({ onSelect }: SpotListProps) {
  const listRef = useListRef(null);
  const { selectedId, select } = useLocationSelection();
  const { shownSpots, status, reload, query, setQuery, visitFilter, setVisitFilter } = useMapData();
  const { readOnly } = useVisits();
  // A card is about this tall in the sidebar, until the first one is measured.
  const [rowHeight, setRowHeight] = useState(345);

  // Bring the selected spot into view, e.g. after a click on its pin. It may
  // be hidden by the search or the filter.
  useEffect(() => {
    if (selectedId === null) return;
    const index = shownSpots.findIndex((s) => s.id === selectedId);
    if (index === -1) return;
    listRef.current?.scrollToRow({ align: "smart", behavior: "smooth", index });
  }, [listRef, selectedId, shownSpots, rowHeight]);

  return (
    <Stack sx={{ flex: 1, minHeight: 0 }}>
      <Stack spacing={1} sx={{ px: 2, pb: 1.5 }}>
        <TextField
          size="small"
          fullWidth
          placeholder="検索 (名前・住所)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          slotProps={{
            htmlInput: { "aria-label": "検索" },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            },
          }}
        />
        {readOnly ? null : (
          <ToggleButtonGroup
            size="small"
            fullWidth
            exclusive
            value={visitFilter}
            onChange={(_, value: VisitFilter | null) => {
              if (value) setVisitFilter(value);
            }}
            aria-label="訪問状態で絞り込み"
          >
            <ToggleButton value="all">すべて</ToggleButton>
            <ToggleButton value="visited">訪問済み</ToggleButton>
            <ToggleButton value="unvisited">未訪問</ToggleButton>
          </ToggleButtonGroup>
        )}
      </Stack>
      {shownSpots.length > 0 ? (
        <List
          listRef={listRef}
          rowComponent={SpotRow}
          rowCount={shownSpots.length}
          rowHeight={rowHeight}
          rowProps={{
            spots: shownSpots,
            selectedId,
            onSelect: (spotId: string) => {
              select(spotId);
              onSelect?.(spotId);
            },
            onMeasure: setRowHeight,
          }}
          style={{ flex: 1, minHeight: 0 }}
        />
      ) : (
        <Box role="status" sx={{ px: 2, py: 3, textAlign: "center" }}>
          {status === "loading" ? (
            <CircularProgress size={28} aria-label="読み込み中" />
          ) : status === "error" ? (
            <Alert
              severity="error"
              action={
                <Button color="inherit" size="small" onClick={reload}>
                  再読み込み
                </Button>
              }
            >
              スポットを読み込めませんでした。
            </Alert>
          ) : (
            <Typography variant="body2" color="text.secondary">
              該当するスポットがありません。
            </Typography>
          )}
        </Box>
      )}
    </Stack>
  );
}

export default SpotList;
