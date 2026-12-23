import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Drawer from "@mui/material/Drawer";
import Fab from "@mui/material/Fab";
import Snackbar from "@mui/material/Snackbar";
import type { Theme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useEffect, useState } from "react";
import ShareDialog from "./account/ShareDialog";
import useAccount from "./account/useAccount";
import SpotMap from "./map/SpotMap";
import Sidebar from "./Sidebar";
import { filterSpots, type SpotFilter } from "./spots/filter";
import SpotCard from "./spots/SpotCard";
import SpotList from "./spots/SpotList";
import useSpots from "./spots/useSpots";

const sidebarWidth = 400;

const initialParams = new URLSearchParams(window.location.search);
// Set when the visits someone shared are shown instead of one's own.
const sharedUserId = initialParams.get("user");

function App() {
  const isWide = useMediaQuery((theme: Theme) => theme.breakpoints.up("md"));
  const [requestedId, setSelectedId] = useState(initialParams.get("spotId"));
  const [filter, setFilter] = useState<SpotFilter>({ query: "", visit: "all" });
  const [isListOpen, setIsListOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [error, setError] = useState<string | null>(
    initialParams.get("login") === "failed" ? "ログインできませんでした。" : null
  );
  const { spots, isLoaded } = useSpots(setError);
  const { me, visits, changeVisited, saveSettings, logout } = useAccount(sharedUserId, setError);
  // The link may be to a spot that no longer exists.
  const selectedId = spots.length === 0 || spots.some((spot) => spot.id === requestedId) ? requestedId : null;

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("login");
    if (selectedId) url.searchParams.set("spotId", selectedId);
    else url.searchParams.delete("spotId");
    window.history.replaceState(null, "", url);
  }, [selectedId]);

  const visitedSpotIds = new Set(visits?.visitedSpotIds);
  const availableSpots = sharedUserId ? spots.filter((spot) => visitedSpotIds.has(spot.id)) : spots;
  const shownSpots = filterSpots(availableSpots, filter, visitedSpotIds);
  const selectedSpot = availableSpots.find((spot) => spot.id === selectedId) ?? null;

  const sidebar = (
    <Sidebar
      visits={visits}
      spotCount={spots.length}
      isShared={sharedUserId !== null}
      isLoggedIn={me !== null}
      onShare={() => setIsShareOpen(true)}
      onLogout={() => {
        logout();
        setFilter((prev) => ({ ...prev, visit: "all" }));
      }}
    >
      <SpotList
        spots={shownSpots}
        selectedId={selectedId}
        visitedSpotIds={visitedSpotIds}
        onSelect={(spotId) => {
          setSelectedId(spotId);
          setIsListOpen(false);
        }}
        filter={filter}
        onFilterChange={setFilter}
        showVisitFilter={me !== null}
      />
    </Sidebar>
  );

  return (
    <Box sx={{ display: "flex", height: "100dvh" }}>
      <Drawer
        variant={isWide ? "permanent" : "temporary"}
        anchor={isWide ? "left" : "bottom"}
        open={isWide || isListOpen}
        onClose={() => setIsListOpen(false)}
        sx={isWide ? { width: sidebarWidth, flexShrink: 0 } : undefined}
        slotProps={{
          paper: {
            sx: isWide
              ? { width: sidebarWidth }
              : { height: "85dvh", borderTopLeftRadius: 28, borderTopRightRadius: 28 },
          },
        }}
      >
        {sidebar}
      </Drawer>

      <Box component="main" sx={{ position: "relative", flex: 1, minWidth: 0 }}>
        <SpotMap
          spots={shownSpots.filter((spot) => !spot.isClosed)}
          selectedSpot={selectedSpot}
          visitedSpotIds={visitedSpotIds}
          onSelect={setSelectedId}
          selectedOffsetY={isWide ? 0 : 160}
          showLocation={isLoaded}
          followLocation={selectedId === null && !sharedUserId}
          fitToSpots={sharedUserId !== null && !initialParams.has("spotId")}
        />
        {/* Leaflet's controls are at z-index 1000. */}
        {selectedSpot ? (
          <Box
            sx={{
              position: "absolute",
              zIndex: 1001,
              left: 16,
              bottom: 24,
              width: "min(360px, calc(100% - 32px))",
              maxHeight: "calc(100% - 48px)",
              overflowY: "auto",
            }}
          >
            <SpotCard
              key={selectedSpot.id}
              spot={selectedSpot}
              isVisited={visitedSpotIds.has(selectedSpot.id)}
              onToggleVisited={me ? () => changeVisited(selectedSpot.id, !visitedSpotIds.has(selectedSpot.id)) : undefined}
              onClose={() => setSelectedId(null)}
            />
          </Box>
        ) : isWide ? null : (
          <Fab
            variant="extended"
            color="primary"
            onClick={() => setIsListOpen(true)}
            sx={{ position: "absolute", zIndex: 1001, right: 16, bottom: 32, gap: 1 }}
          >
            <FormatListBulletedIcon />
            スポット一覧
          </Fab>
        )}
      </Box>

      {me && isShareOpen ? (
        <ShareDialog me={me} onSave={saveSettings} onClose={() => setIsShareOpen(false)} />
      ) : null}
      <Snackbar
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
        open={error !== null}
        autoHideDuration={6000}
        onClose={() => setError(null)}
      >
        <Alert severity="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default App;
