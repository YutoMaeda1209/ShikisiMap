import Box from "@mui/material/Box";
import LinearProgress from "@mui/material/LinearProgress";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";
import type { RegionProgress } from "../spots/regions";
import ProgressCircle from "./ProgressCircle";

export type SharedVisitsTab = "progress" | "spots";

type SharedVisitsProps = {
  tab: SharedVisitsTab;
  onTabChange: (tab: SharedVisitsTab) => void;
  displayName: string;
  visitedCount: number;
  spotCount: number;
  regions: RegionProgress[];
  onSelectRegion: (name: string) => void;
  /** スポットの一覧 */
  children: ReactNode;
};

function SharedVisits({
  tab,
  onTabChange,
  displayName,
  visitedCount,
  spotCount,
  regions,
  onSelectRegion,
  children,
}: SharedVisitsProps) {
  return (
    <>
      <Tabs value={tab} onChange={(_, value) => onTabChange(value)} variant="fullWidth" sx={{ flexShrink: 0, mb: 2 }}>
        <Tab value="progress" label="達成率" />
        <Tab value="spots" label="スポット一覧" />
      </Tabs>
      {tab === "spots" ? (
        children
      ) : (
        <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
          <Stack spacing={1} sx={{ px: 2, alignItems: "center" }}>
            <Typography variant="subtitle1" component="h2" sx={{ textAlign: "center", overflowWrap: "anywhere" }}>
              {displayName}さんの巡礼記録
            </Typography>
            <ProgressCircle visitedCount={visitedCount} spotCount={spotCount} size={144} />
            <Typography>
              {visitedCount} / {spotCount} か所
            </Typography>
          </Stack>
          <List aria-label="地域別の達成率">
            {regions.map((region) => (
              <ListItem key={region.name} disablePadding>
                <ListItemButton onClick={() => onSelectRegion(region.name)} sx={{ display: "block" }}>
                  <Stack direction="row" sx={{ justifyContent: "space-between", mb: 0.5 }}>
                    <Typography variant="body2">{region.name}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {region.visitedCount} / {region.spots.length}
                    </Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    color="success"
                    value={(region.visitedCount / region.spots.length) * 100}
                    aria-label={`${region.name}の達成率`}
                    sx={{ height: 8, borderRadius: 4 }}
                  />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        </Box>
      )}
    </>
  );
}

export default SharedVisits;
