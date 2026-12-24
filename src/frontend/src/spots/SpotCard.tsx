import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActions from "@mui/material/CardActions";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import LiteYouTubeEmbed from "react-lite-youtube-embed";
import "react-lite-youtube-embed/dist/LiteYouTubeEmbed.css";
import type { Spot } from "../api";

type SpotCardProps = {
  spot: Spot;
  isVisited: boolean;
  /** Left out when the visits cannot be changed. */
  onToggleVisited?: () => void;
  /** Left out for everyone but the admin. */
  onEdit?: () => void;
  onClose: () => void;
};

function SpotCard({ spot, isVisited, onToggleVisited, onEdit, onClose }: SpotCardProps) {
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${spot.name} ${spot.address}`)}`;
  return (
    <Card elevation={3}>
      <CardHeader
        title={spot.name}
        slotProps={{ title: { variant: "h6", component: "h2" } }}
        action={
          <IconButton aria-label="閉じる" onClick={onClose}>
            <CloseIcon />
          </IconButton>
        }
        sx={{ py: 1 }}
      />
      {spot.appearances.map(({ youtubeId, timestamp }) => (
        <LiteYouTubeEmbed
          key={`${youtubeId}-${timestamp}`}
          id={youtubeId}
          title={spot.name}
          lazyLoad
          params={`start=${timestamp}`}
        />
      ))}
      <CardContent sx={{ py: 1 }}>
        <Link href={mapsUrl} target="_blank" rel="noopener noreferrer" variant="body2">
          {spot.address}
        </Link>
      </CardContent>
      <CardActions sx={{ px: 2, pb: 2, pt: 0 }}>
        {spot.isClosed ? <Chip label="閉業" size="small" /> : null}
        {onToggleVisited ? (
          <Button
            variant={isVisited ? "contained" : "outlined"}
            color={isVisited ? "success" : "primary"}
            startIcon={isVisited ? <CheckIcon /> : null}
            aria-pressed={isVisited}
            onClick={onToggleVisited}
          >
            {isVisited ? "訪問済み" : "訪問済みにする"}
          </Button>
        ) : isVisited ? (
          <Chip icon={<CheckIcon />} label="訪問済み" size="small" color="success" />
        ) : null}
        {onEdit ? <Button onClick={onEdit}>編集</Button> : null}
      </CardActions>
    </Card>
  );
}

export default SpotCard;
