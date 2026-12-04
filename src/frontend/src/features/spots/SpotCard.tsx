import CheckIcon from "@mui/icons-material/Check";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import CardActions from "@mui/material/CardActions";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import LiteYouTubeEmbed from "react-lite-youtube-embed";
import "react-lite-youtube-embed/dist/LiteYouTubeEmbed.css";
import { googleMapsUrl, type Spot } from "../../lib/api";
import { stateColors } from "../../theme";
import { requestVisitDialog, useVisits } from "../visits/visitsContext";

type SpotCardProps = {
  spot: Spot;
  selected?: boolean;
  /** Makes the title select the spot, as in the list. */
  onSelect?: () => void;
  /** The title is drawn by the surrounding component, as in the bottom sheet. */
  hideTitle?: boolean;
};

// A spot: title, video, address, visitor count and the visit button.
function SpotCard({ spot, selected = false, onSelect, hideTitle = false }: SpotCardProps) {
  const { visits, visitedSpotIds, readOnly } = useVisits();
  // Appearances are ordered newest first, so 0 is the latest video.
  const [appearanceIndex, setAppearanceIndex] = useState(0);

  const count = spot.appearances.length;
  const index = Math.min(appearanceIndex, Math.max(0, count - 1));
  const appearance = count > 0 ? spot.appearances[index] : null;
  const isVisited = visitedSpotIds.has(spot.id);
  const visitCount = visits.filter((v) => v.spotId === spot.id).length;

  const title = (
    <CardContent sx={{ pb: 1 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <Typography variant="h6" component="h3" noWrap sx={{ flex: 1, fontWeight: "bold" }}>
          {spot.name}
        </Typography>
        {spot.isClosed ? <Chip label="閉業" size="small" color="error" /> : null}
      </Stack>
    </CardContent>
  );

  return (
    <Card
      variant="outlined"
      sx={{
        borderColor: selected ? "secondary.main" : undefined,
        borderWidth: selected ? 2 : 1,
        bgcolor: spot.isClosed ? "action.hover" : undefined,
      }}
    >
      {hideTitle ? null : onSelect ? (
        <CardActionArea onClick={onSelect} aria-current={selected ? "true" : undefined}>
          {title}
        </CardActionArea>
      ) : (
        title
      )}
      <Box sx={{ aspectRatio: "16 / 9", bgcolor: "grey.200" }}>
        {appearance ? (
          <LiteYouTubeEmbed
            key={appearance.id}
            id={appearance.youtubeId}
            title={spot.name}
            lazyLoad
            params={`start=${appearance.timestamp}`}
          />
        ) : (
          <Stack sx={{ height: "100%", alignItems: "center", justifyContent: "center" }}>
            <Typography variant="body2" color="text.secondary">
              動画はありません
            </Typography>
          </Stack>
        )}
      </Box>
      <CardContent sx={{ py: 1 }}>
        <Link
          href={googleMapsUrl(spot)}
          target="_blank"
          rel="noopener noreferrer"
          variant="body2"
          color="inherit"
          sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
        >
          <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {spot.address}
          </Box>
          <OpenInNewIcon fontSize="inherit" />
        </Link>
      </CardContent>
      <CardActions sx={{ pt: 0, px: 2, pb: 1.5, gap: 1 }}>
        <Typography variant="body2" color="text.secondary" noWrap title="訪問を記録したユーザーの数" sx={{ flex: 1 }}>
          {spot.visitorCount} 人が訪問
        </Typography>
        {count > 1 ? (
          <Stack direction="row" sx={{ alignItems: "center" }}>
            <IconButton size="small" aria-label="前の動画" onClick={() => setAppearanceIndex((index - 1 + count) % count)}>
              <ChevronLeftIcon fontSize="small" />
            </IconButton>
            <Typography variant="body2" aria-live="polite" noWrap>
              動画 {index + 1} / {count}
            </Typography>
            <IconButton size="small" aria-label="次の動画" onClick={() => setAppearanceIndex((index + 1) % count)}>
              <ChevronRightIcon fontSize="small" />
            </IconButton>
          </Stack>
        ) : null}
        {readOnly ? (
          isVisited ? (
            <Chip icon={<CheckIcon />} label="訪問済み" size="small" color="success" variant="outlined" />
          ) : null
        ) : (
          <Button
            size="small"
            variant={isVisited ? "contained" : "outlined"}
            color={isVisited ? "success" : "secondary"}
            startIcon={isVisited ? <CheckIcon /> : undefined}
            onClick={() => requestVisitDialog(spot.id)}
            sx={{ flexShrink: 0, borderRadius: 999, ...(isVisited ? {} : { color: stateColors.unvisited }) }}
          >
            {isVisited ? `訪問済み${visitCount > 1 ? ` (${visitCount})` : ""}` : "訪問を記録"}
          </Button>
        )}
      </CardActions>
    </Card>
  );
}

export default SpotCard;
