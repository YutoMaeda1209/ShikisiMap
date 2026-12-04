import CloseIcon from "@mui/icons-material/Close";
import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import SwipeableDrawer from "@mui/material/SwipeableDrawer";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import { useEffect, useState, type ReactNode } from "react";
import logo from "../../assets/img/logo.webp";
import MapView from "../map/MapView";
import { useLocationSelection } from "../spots/locationSelectionContext";
import { useMapData } from "../spots/mapDataContext";
import SpotCard from "../spots/SpotCard";
import SpotList from "./SpotList";

const sidebarWidth = 400;

function Title() {
  return (
    <Stack spacing={0.5} sx={{ alignItems: "center" }}>
      <Box component="img" src={logo} alt="ShikisiMap" sx={{ width: "100%", maxHeight: 80, objectFit: "contain" }} />
      <Typography variant="subtitle1" component="h1" sx={{ fontWeight: "bold", wordBreak: "keep-all" }}>
        非公式 敷嶋てとら <wbr />
        聖地巡礼マップ
      </Typography>
    </Stack>
  );
}

type MapLayoutProps = {
  /** What stands under the title: the visitor's progress, or a profile's heading. */
  status: ReactNode;
};

// The map with the spot list: a sidebar on wide screens, and bottom sheets on
// narrow ones.
function MapLayout({ status }: MapLayoutProps) {
  const theme = useTheme();
  const isWide = useMediaQuery(theme.breakpoints.up("md"));
  return isWide ? <WideLayout status={status} /> : <NarrowLayout status={status} />;
}

function WideLayout({ status }: MapLayoutProps) {
  return (
    <Box sx={{ display: "flex", height: "100dvh" }}>
      <Drawer
        variant="permanent"
        sx={{
          width: sidebarWidth,
          flexShrink: 0,
          "& .MuiDrawer-paper": { width: sidebarWidth, boxSizing: "border-box" },
        }}
      >
        <Stack spacing={1.5} sx={{ p: 2 }}>
          <Title />
          {status}
        </Stack>
        <SpotList />
      </Drawer>
      <Box component="main" sx={{ flex: 1, minWidth: 0 }}>
        <MapView />
      </Box>
    </Box>
  );
}

function NarrowLayout({ status }: MapLayoutProps) {
  const { selectedId, select } = useLocationSelection();
  const { allSpots } = useMapData();
  const [isListOpen, setIsListOpen] = useState(false);
  const [sheet, setSheet] = useState<HTMLDivElement | null>(null);
  const [sheetHeight, setSheetHeight] = useState(0);
  const selectedSpot = allSpots.find((s) => s.id === selectedId) ?? null;
  const isSheetOpen = selectedSpot !== null && !isListOpen;

  // The map keeps the selected spot above the sheet.
  useEffect(() => {
    if (!sheet || !isSheetOpen) return;
    const observer = new ResizeObserver(() => setSheetHeight(sheet.offsetHeight));
    observer.observe(sheet);
    return () => observer.disconnect();
  }, [sheet, isSheetOpen]);

  const sheetPaperSx = {
    width: "min(640px, 100%)",
    mx: "auto",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  };

  return (
    <Box sx={{ position: "relative", height: "100dvh" }}>
      <MapView onMapClick={() => select(null)} bottomInset={isSheetOpen ? sheetHeight : 0} />

      {/* Leaflet's controls are at z-index 1000. */}
      <Paper
        elevation={6}
        sx={{ position: "absolute", left: 8, right: 8, bottom: 8, zIndex: 1100, p: 1.5, maxWidth: 640, mx: "auto" }}
      >
        <Stack spacing={1}>
          {status}
          <Button
            variant="contained"
            startIcon={<FormatListBulletedIcon />}
            onClick={() => setIsListOpen(true)}
          >
            スポット一覧
          </Button>
        </Stack>
      </Paper>

      <SwipeableDrawer
        anchor="bottom"
        open={isListOpen}
        onOpen={() => setIsListOpen(true)}
        onClose={() => setIsListOpen(false)}
        disableSwipeToOpen
        slotProps={{ paper: { sx: { ...sheetPaperSx, height: "85dvh" } } }}
      >
        <Box sx={{ width: 32, height: 4, bgcolor: "grey.400", borderRadius: 2, mx: "auto", mt: 1 }} />
        <Stack direction="row" sx={{ alignItems: "center", px: 2, py: 1 }}>
          <Typography variant="h6" component="h2" sx={{ flex: 1 }}>
            スポット一覧
          </Typography>
          <IconButton aria-label="閉じる" onClick={() => setIsListOpen(false)}>
            <CloseIcon />
          </IconButton>
        </Stack>
        <SpotList onSelect={() => setIsListOpen(false)} />
      </SwipeableDrawer>

      {/* Not modal, so that the map stays usable while a spot is shown. */}
      <Drawer
        variant="persistent"
        anchor="bottom"
        open={isSheetOpen}
        slotProps={{ paper: { ref: setSheet, elevation: 8, sx: { ...sheetPaperSx, maxHeight: "70dvh" } } }}
      >
        {selectedSpot ? (
          <>
            <Stack direction="row" sx={{ alignItems: "center", gap: 1, pl: 2, pr: 1, pt: 1 }}>
              <Typography variant="h6" component="h2" noWrap sx={{ flex: 1, fontWeight: "bold" }}>
                {selectedSpot.name}
              </Typography>
              <IconButton aria-label="閉じる" onClick={() => select(null)}>
                <CloseIcon />
              </IconButton>
            </Stack>
            <Box sx={{ p: 2, pt: 1 }}>
              <SpotCard key={selectedSpot.id} spot={selectedSpot} hideTitle />
            </Box>
          </>
        ) : null}
      </Drawer>
    </Box>
  );
}

export default MapLayout;
