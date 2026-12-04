import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Profile } from "../../lib/api";
import { useAuth } from "../auth/authContext";
import { requestAccountDialog } from "../dialogs/dialogEvents";
import { useMapData } from "../spots/mapDataContext";
import { useVisits } from "../visits/visitsContext";

/** The visitor's progress and the button that opens the account dialog. */
export function VisitorStatus() {
  const { me, isLoading } = useAuth();
  const { allSpots } = useMapData();
  const { visitedSpotIds } = useVisits();

  // Closed spots can no longer be visited, so they count on neither side.
  const openSpots = allSpots.filter((s) => !s.isClosed);
  const visitedCount = openSpots.filter((s) => visitedSpotIds.has(s.id)).length;
  const percent = openSpots.length === 0 ? 0 : (visitedCount / openSpots.length) * 100;

  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" noWrap>
          {visitedCount} / {openSpots.length} 件 訪問済み
        </Typography>
        <LinearProgress
          variant="determinate"
          value={percent}
          color="success"
          aria-label="訪問済みの割合"
          sx={{ mt: 0.5, height: 6, borderRadius: 3 }}
        />
      </Box>
      <Button
        variant="outlined"
        size="small"
        startIcon={<AccountCircleIcon />}
        onClick={requestAccountDialog}
        disabled={isLoading}
        sx={{ maxWidth: "50%", borderRadius: 999 }}
      >
        <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {me ? me.displayName : "ログイン"}
        </Box>
      </Button>
    </Stack>
  );
}

/** The heading of someone's public profile. */
export function ProfileStatus({ profile }: { profile: Profile }) {
  return (
    <Stack sx={{ alignItems: "center", textAlign: "center" }}>
      <Typography variant="subtitle1" noWrap sx={{ fontWeight: "bold", maxWidth: "100%" }}>
        {profile.displayName} さんの訪問済みスポット
      </Typography>
      <Typography variant="body2">
        {profile.visitedSpotIds.length} 件 ・ <Link href="/">地図に戻る</Link>
      </Typography>
    </Stack>
  );
}
