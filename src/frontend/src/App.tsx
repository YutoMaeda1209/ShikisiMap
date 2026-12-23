import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Drawer from "@mui/material/Drawer";
import Fab from "@mui/material/Fab";
import Link from "@mui/material/Link";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import type { Theme } from "@mui/material/styles";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useEffect, useState } from "react";
import {
  fetchMe,
  fetchProfile,
  fetchSpots,
  loginUrl,
  logout,
  setVisited,
  updateMe,
  type Me,
  type Profile,
  type Spot,
} from "./api";
import logo from "./assets/img/logo.webp";
import { filterSpots, type SpotFilter } from "./filter";
import ShareDialog from "./ShareDialog";
import SpotCard from "./SpotCard";
import SpotList from "./SpotList";
import SpotMap from "./SpotMap";

const sidebarWidth = 400;

const initialParams = new URLSearchParams(window.location.search);
// Set when the visits someone shared are shown instead of one's own.
const sharedUserId = initialParams.get("user");

function App() {
  const isWide = useMediaQuery((theme: Theme) => theme.breakpoints.up("md"));
  const [spots, setSpots] = useState<Spot[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [selectedId, setSelectedId] = useState(initialParams.get("spotId"));
  const [filter, setFilter] = useState<SpotFilter>({ query: "", visit: "all" });
  const [isListOpen, setIsListOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [error, setError] = useState<string | null>(
    initialParams.get("login") === "failed" ? "ログインできませんでした。" : null
  );

  useEffect(() => {
    fetchSpots()
      .then(
        (loaded) => {
          setSpots(loaded);
          // The link may be to a spot that no longer exists.
          setSelectedId((id) => (loaded.some((spot) => spot.id === id) ? id : null));
        },
        () => setError("スポットを読み込めませんでした。")
      )
      .finally(() => setIsLoaded(true));
    if (sharedUserId) {
      fetchProfile(sharedUserId).then(setProfile, () => setError("この訪問記録は公開されていません。"));
    } else {
      fetchMe().then(setMe, () => setError("ログイン状態を確認できませんでした。"));
    }
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("login");
    if (selectedId) url.searchParams.set("spotId", selectedId);
    else url.searchParams.delete("spotId");
    window.history.replaceState(null, "", url);
  }, [selectedId]);

  const visits = sharedUserId ? profile : me;
  const visitedSpotIds = new Set(visits?.visitedSpotIds);
  const availableSpots = sharedUserId ? spots.filter((spot) => visitedSpotIds.has(spot.id)) : spots;
  const shownSpots = filterSpots(availableSpots, filter, visitedSpotIds);
  const selectedSpot = availableSpots.find((spot) => spot.id === selectedId) ?? null;

  async function toggleVisited(spotId: string) {
    const visited = !visitedSpotIds.has(spotId);
    try {
      await setVisited(spotId, visited);
      setMe(
        (prev) =>
          prev && {
            ...prev,
            visitedSpotIds: visited
              ? [...prev.visitedSpotIds, spotId]
              : prev.visitedSpotIds.filter((id) => id !== spotId),
          }
      );
    } catch {
      setError("訪問記録を保存できませんでした。");
    }
  }

  async function saveSettings(settings: Pick<Me, "displayName" | "profilePublic">) {
    try {
      setMe(await updateMe(settings));
    } catch {
      setError("設定を保存できませんでした。");
    }
  }

  async function handleLogout() {
    try {
      await logout();
      setMe(null);
      setFilter((prev) => ({ ...prev, visit: "all" }));
    } catch {
      setError("ログアウトできませんでした。");
    }
  }

  const sidebar = (
    <>
      <Stack spacing={1} sx={{ p: 2, alignItems: "center" }}>
        <Box component="img" src={logo} alt="ShikisiMap" sx={{ maxWidth: "100%", maxHeight: 72 }} />
        <Typography variant="subtitle1" component="h1">
          非公式 敷嶋てとら 聖地巡礼マップ
        </Typography>
        {visits ? (
          <Typography variant="body2" color="text.secondary">
            {visits.displayName}さん: {visitedSpotIds.size} / {spots.length} 件訪問済み
          </Typography>
        ) : null}
        {sharedUserId ? (
          <Button href="/">自分の地図を開く</Button>
        ) : me ? (
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" onClick={() => setIsShareOpen(true)}>
              共有
            </Button>
            <Button onClick={handleLogout}>ログアウト</Button>
          </Stack>
        ) : (
          <Button variant="contained" href={loginUrl}>
            Googleでログイン
          </Button>
        )}
      </Stack>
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
      <Link href="/licenses.html" variant="caption" color="text.secondary" sx={{ p: 1, textAlign: "center" }}>
        ライセンス
      </Link>
    </>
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
              onToggleVisited={me ? () => toggleVisited(selectedSpot.id) : undefined}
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
