import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Drawer from "@mui/material/Drawer";
import Fab from "@mui/material/Fab";
import Snackbar from "@mui/material/Snackbar";
import type { Theme } from "@mui/material/styles";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useEffect, useState } from "react";
import ProgressCircle from "./account/ProgressCircle";
import ShareDialog from "./account/ShareDialog";
import SharedVisits, { type SharedVisitsTab } from "./account/SharedVisits";
import useAccount from "./account/useAccount";
import SpotDialog from "./admin/SpotDialog";
import SpotMap from "./map/SpotMap";
import type { Spot } from "./api";
import logo from "./assets/img/logo.webp";
import Sidebar from "./Sidebar";
import { filterSpots, type SpotFilter } from "./spots/filter";
import { groupByRegion } from "./spots/regions";
import SpotCard from "./spots/SpotCard";
import SpotList from "./spots/SpotList";
import useSpots from "./spots/useSpots";

const sidebarWidth = 400;
// index.htmlのtitleと同じ
const siteTitle = "ShikisiMap | 非公式 敷嶋てとら聖地巡礼マップ";

const initialParams = new URLSearchParams(window.location.search);
// 共有された他のユーザーの訪問記録を表示するときのユーザーID
const sharedUserId = initialParams.get("user");

function App() {
  const isWide = useMediaQuery((theme: Theme) => theme.breakpoints.up("md"));
  const [requestedId, setSelectedId] = useState(initialParams.get("spotId"));
  const [filter, setFilter] = useState<SpotFilter>({ query: "", visit: "all" });
  const [isListOpen, setIsListOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  /** 編集中のスポット。追加の場合は"new" */
  const [editedSpot, setEditedSpot] = useState<Spot | "new" | null>(null);
  const [sharedTab, setSharedTab] = useState<SharedVisitsTab>("progress");
  // 同じ地域をもう一度選んだときも地図を移動できるよう、選んだ回数を持つ。
  const [focus, setFocus] = useState<{ region: string | null; count: number }>({ region: null, count: 0 });
  const [error, setError] = useState<string | null>(
    initialParams.get("login") === "failed" ? "ログインできませんでした。" : null
  );
  // 301リダイレクトではリファラーから旧ドメインを判別できないので、Cloudflareのリダイレクトルールでfromを付ける。
  const [isOldDomainNoticeOpen, setIsOldDomainNoticeOpen] = useState(initialParams.get("from") === "yuchigames");
  const { spots, reloadSpots } = useSpots(setError);
  const { me, isLoaded: isAccountLoaded, visits, changeVisited, saveSettings, logout } = useAccount(sharedUserId, setError);
  // リンク先のスポットが削除されている場合がある。
  const selectedId = spots.length === 0 || spots.some((spot) => spot.id === requestedId) ? requestedId : null;

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("login");
    url.searchParams.delete("from");
    if (selectedId) url.searchParams.set("spotId", selectedId);
    else url.searchParams.delete("spotId");
    window.history.replaceState(null, "", url);

    // ブラウザの共有機能はcanonicalのURLを使うことがあるので、表示中のスポットに合わせる。
    // 共有された訪問記録は検索結果に載せないので、canonicalを使わない。
    if (sharedUserId) return;
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = new URL(selectedId ? `/?spotId=${selectedId}` : "/", canonical.href).href;
  }, [selectedId]);

  // スポットの読み込み前や失敗時に、誤って0%と表示しないようにする。
  const sharedVisits = sharedUserId && spots.length > 0 ? visits : null;
  const visitedSpotIds = new Set(visits?.visitedSpotIds);
  const availableSpots = sharedUserId && !visits ? [] : spots;
  // 閉業したスポットはもう訪問できないので、件数に含めない。
  const openSpots = spots.filter((spot) => !spot.isClosed);
  const visitedSpots = openSpots.filter((spot) => visitedSpotIds.has(spot.id));
  const regions = groupByRegion(openSpots, visitedSpotIds);
  const focusedSpots = regions.find((region) => region.name === focus.region)?.spots;
  // リンク先のスポットがない場合は、他のスポットが収まる範囲を表示する。
  const hasLinkedSpot = availableSpots.some((spot) => spot.id === initialParams.get("spotId"));
  const shownSpots = filterSpots(availableSpots, filter, visitedSpotIds);
  const selectedSpot = availableSpots.find((spot) => spot.id === selectedId) ?? null;
  // 共有された訪問記録と、スポットの読み込み前は、HTMLのtitleのままにする。
  const title =
    sharedUserId || spots.length === 0
      ? null
      : selectedSpot
        ? `${selectedSpot.name} | 非公式 敷嶋てとら聖地巡礼マップ`
        : siteTitle;

  useEffect(() => {
    if (title) document.title = title;
  }, [title]);

  const list = (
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
      showVisitFilter={visits !== null}
    />
  );

  const sidebar = (
    <Sidebar
      displayName={me?.displayName ?? null}
      visitedCount={visitedSpots.length}
      spotCount={openSpots.length}
      isShared={sharedUserId !== null}
      isLoggedIn={isAccountLoaded ? me !== null : null}
      onAddSpot={me?.isAdmin ? () => setEditedSpot("new") : undefined}
      onShare={() => setIsShareOpen(true)}
      onLogout={() => {
        logout();
        setFilter((prev) => ({ ...prev, visit: "all" }));
      }}
    >
      {sharedVisits ? (
        <SharedVisits
          tab={sharedTab}
          onTabChange={setSharedTab}
          displayName={sharedVisits.displayName}
          visitedCount={visitedSpots.length}
          spotCount={openSpots.length}
          regions={regions}
          onSelectRegion={(region) => {
            setFocus((prev) => ({ region, count: prev.count + 1 }));
            setFilter({ query: "", visit: "all" });
            setSelectedId(null);
            setIsListOpen(false);
          }}
        >
          {list}
        </SharedVisits>
      ) : (
        list
      )}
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
          fitKey={focus.count}
          fitSpots={
            focusedSpots ??
            (sharedUserId && !hasLinkedSpot ? (visitedSpots.length > 0 ? visitedSpots : availableSpots) : [])
          }
          // カードの下端 (104px) とピンの高さ (41px) を避ける。
          fitPaddingTop={isWide ? 48 : 152}
          isShared={sharedUserId !== null}
        />
        {/* Leafletの操作ボタンのz-indexが1000なので、その上に重ねる。 */}
        {/* 共有された訪問記録では、同じ位置に達成率を表示する。 */}
        {!isWide && !sharedUserId && !selectedSpot ? (
          <Card elevation={3} sx={{ position: "absolute", zIndex: 1001, top: 12, left: 12 }}>
            <CardActionArea onClick={() => setIsListOpen(true)} sx={{ px: 1.75, py: 1 }}>
              {/* 画像の上下にある余白を切り取る。 */}
              <Box
                component="img"
                src={logo}
                alt="ShikisiMap"
                sx={{ display: "block", width: 168, height: 28, objectFit: "cover" }}
              />
              <Typography variant="caption" component="div" color="text.secondary">
                非公式 敷嶋てとら 聖地巡礼マップ
              </Typography>
            </CardActionArea>
          </Card>
        ) : null}
        {!isWide && sharedVisits && !selectedSpot ? (
          <Card elevation={3} sx={{ position: "absolute", zIndex: 1001, top: 16, left: 16, right: 16 }}>
            <CardActionArea
              onClick={() => setIsListOpen(true)}
              sx={{ display: "flex", justifyContent: "flex-start", gap: 2, p: 1.5 }}
            >
              <ProgressCircle visitedCount={visitedSpots.length} spotCount={openSpots.length} size={64} />
              <Box sx={{ minWidth: 0 }}>
                <Typography noWrap>{sharedVisits.displayName}さんの巡礼記録</Typography>
                <Typography variant="body2" color="text.secondary">
                  {visitedSpots.length} / {openSpots.length} か所
                </Typography>
              </Box>
            </CardActionArea>
          </Card>
        ) : null}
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
              onEdit={me?.isAdmin ? () => setEditedSpot(selectedSpot) : undefined}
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
            {sharedUserId ? "達成率と一覧" : "スポット一覧"}
          </Fab>
        )}
      </Box>

      {me && isShareOpen ? (
        <ShareDialog
          me={me}
          visitedCount={visitedSpots.length}
          spotCount={openSpots.length}
          onSave={saveSettings}
          onClose={() => setIsShareOpen(false)}
        />
      ) : null}
      {editedSpot ? (
        <SpotDialog
          spot={editedSpot === "new" ? null : editedSpot}
          onSaved={async (spotId) => {
            await reloadSpots();
            setSelectedId(spotId);
            setIsListOpen(false);
            setEditedSpot(null);
          }}
          onClose={() => setEditedSpot(null)}
        />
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
      {/* 同じ位置に出るエラーと重ならないよう、エラーが消えてから表示する。 */}
      <Snackbar
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
        open={isOldDomainNoticeOpen && error === null}
      >
        <Alert severity="warning" onClose={() => setIsOldDomainNoticeOpen(false)}>
          <AlertTitle>サイトのURLが変わりました</AlertTitle>
          map.yuchigames.comは近日中に使えなくなります。ブックマークやリンクをhttps://map.mendako.dev/に変更してください。
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default App;
