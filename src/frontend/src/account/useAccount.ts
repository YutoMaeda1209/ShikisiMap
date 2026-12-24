import { useEffect, useState } from "react";
import { fetchMe, fetchProfile, logout, setVisited, updateMe, type Me, type Profile } from "../api";

/** The logged-in user, or the shared profile when sharedUserId is set. */
function useAccount(sharedUserId: string | null, onError: (message: string) => void) {
  const [me, setMe] = useState<Me | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    if (sharedUserId) {
      fetchProfile(sharedUserId).then(setProfile, () => onError("この訪問記録は公開されていません。"));
    } else {
      fetchMe().then(setMe, () => onError("ログイン状態を確認できませんでした。"));
    }
  }, [sharedUserId, onError]);

  async function changeVisited(spotId: string, visited: boolean) {
    try {
      await setVisited(spotId, visited);
      setMe(
        (prev) =>
          prev && {
            ...prev,
            // Filtered in both cases, as a double click records the visit twice.
            visitedSpotIds: [...prev.visitedSpotIds.filter((id) => id !== spotId), ...(visited ? [spotId] : [])],
          }
      );
    } catch {
      onError("訪問記録を保存できませんでした。");
    }
  }

  async function saveSettings(settings: Pick<Me, "displayName" | "profilePublic">) {
    try {
      setMe(await updateMe(settings));
    } catch {
      onError("設定を保存できませんでした。");
    }
  }

  async function handleLogout() {
    try {
      await logout();
      setMe(null);
    } catch {
      onError("ログアウトできませんでした。");
    }
  }

  return { me, visits: sharedUserId ? profile : me, changeVisited, saveSettings, logout: handleLogout };
}

export default useAccount;
