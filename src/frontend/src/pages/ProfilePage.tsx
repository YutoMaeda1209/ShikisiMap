import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Stack from "@mui/material/Stack";
import { useEffect, useState } from "react";
import MapLayout from "../features/sidebar/MapLayout";
import { ProfileStatus } from "../features/sidebar/SidebarStatus";
import LocationSelectionProvider from "../features/spots/LocationSelectionProvider";
import MapDataProvider from "../features/spots/MapDataProvider";
import UrlManager from "../features/spots/UrlManager";
import ProfileVisitsProvider from "../features/visits/ProfileVisitsProvider";
import { api, ApiError, type Profile } from "../lib/api";

// Someone's public profile: the same map, limited to the spots they visited.
function ProfilePage({ userId }: { userId: string }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<"notFound" | "failed" | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<Profile>(`/users/${userId}`)
      .then((p) => {
        if (!cancelled) setProfile(p);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof ApiError && err.status === 404 ? "notFound" : "failed");
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (error || !profile) {
    return (
      <Stack spacing={2} sx={{ height: "100dvh", p: 3, alignItems: "center", justifyContent: "center" }}>
        {error ? (
          <>
            <Alert severity={error === "notFound" ? "info" : "error"}>
              {error === "notFound"
                ? "このプロフィールは存在しないか、公開されていません。"
                : "プロフィールを読み込めませんでした。"}
            </Alert>
            <Button href="/" variant="outlined">
              地図に戻る
            </Button>
          </>
        ) : (
          <CircularProgress aria-label="読み込み中" />
        )}
      </Stack>
    );
  }

  return (
    <LocationSelectionProvider>
      <ProfileVisitsProvider visitedSpotIds={profile.visitedSpotIds}>
        <MapDataProvider onlySpotIds={profile.visitedSpotIds}>
          <MapLayout status={<ProfileStatus profile={profile} />} />
          <UrlManager />
        </MapDataProvider>
      </ProfileVisitsProvider>
    </LocationSelectionProvider>
  );
}

export default ProfilePage;
