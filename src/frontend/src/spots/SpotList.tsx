import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SearchIcon from "@mui/icons-material/Search";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import InputAdornment from "@mui/material/InputAdornment";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { useEffect, useState } from "react";
import { List, useListRef, type RowComponentProps } from "react-window";
import type { Spot } from "../api";
import type { SpotFilter } from "./filter";

type RowProps = {
  spots: Spot[];
  selectedId: string | null;
  visitedSpotIds: Set<string>;
  onSelect: (spotId: string) => void;
};

function SpotRow({ index, style, ariaAttributes, spots, selectedId, visitedSpotIds, onSelect }: RowComponentProps<RowProps>) {
  const spot = spots[index];
  return (
    <Box style={style} {...ariaAttributes}>
      <ListItemButton
        selected={spot.id === selectedId}
        onClick={() => onSelect(spot.id)}
        sx={{ height: "100%", gap: 1 }}
      >
        <ListItemText
          primary={spot.name}
          secondary={spot.address}
          slotProps={{ primary: { noWrap: true }, secondary: { noWrap: true } }}
        />
        {spot.isClosed ? <Chip label="閉業" size="small" /> : null}
        {visitedSpotIds.has(spot.id) ? <CheckCircleIcon color="success" titleAccess="訪問済み" /> : null}
      </ListItemButton>
    </Box>
  );
}

type SpotListProps = RowProps & {
  filter: SpotFilter;
  onFilterChange: (filter: SpotFilter) => void;
  showVisitFilter: boolean;
};

function SpotList({ filter, onFilterChange, showVisitFilter, ...rowProps }: SpotListProps) {
  const { spots, selectedId } = rowProps;
  const listRef = useListRef(null);
  // The list cannot scroll before it has been measured.
  const [isMeasured, setIsMeasured] = useState(false);

  useEffect(() => {
    if (!isMeasured) return;
    const index = spots.findIndex((spot) => spot.id === selectedId);
    if (index !== -1) listRef.current?.scrollToRow({ index, align: "smart" });
  }, [listRef, spots, selectedId, isMeasured]);

  return (
    <Stack sx={{ flex: 1, minHeight: 0 }}>
      <Stack spacing={1} sx={{ px: 2, pb: 1 }}>
        <TextField
          size="small"
          fullWidth
          placeholder="検索 (名前・住所)"
          value={filter.query}
          onChange={(event) => onFilterChange({ ...filter, query: event.target.value })}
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
        {showVisitFilter ? (
          <ToggleButtonGroup
            size="small"
            fullWidth
            exclusive
            value={filter.visit}
            onChange={(_, visit: SpotFilter["visit"] | null) => {
              if (visit) onFilterChange({ ...filter, visit });
            }}
            aria-label="訪問状態で絞り込み"
          >
            <ToggleButton value="all">すべて</ToggleButton>
            <ToggleButton value="visited">訪問済み</ToggleButton>
            <ToggleButton value="unvisited">未訪問</ToggleButton>
          </ToggleButtonGroup>
        ) : null}
      </Stack>
      {spots.length > 0 ? (
        <List
          listRef={listRef}
          rowComponent={SpotRow}
          rowCount={spots.length}
          rowHeight={72}
          rowProps={rowProps}
          onResize={() => setIsMeasured(true)}
          style={{ flex: 1, minHeight: 0 }}
        />
      ) : (
        <Typography variant="body2" color="text.secondary" sx={{ p: 2, textAlign: "center" }}>
          該当するスポットがありません。
        </Typography>
      )}
    </Stack>
  );
}

export default SpotList;
