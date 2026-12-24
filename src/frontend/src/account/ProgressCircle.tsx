import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";

type ProgressCircleProps = {
  visitedCount: number;
  spotCount: number;
  size: number;
};

function ProgressCircle({ visitedCount, spotCount, size }: ProgressCircleProps) {
  const rate = spotCount > 0 ? (visitedCount * 100) / spotCount : 0;
  return (
    <Box sx={{ position: "relative", display: "flex", flexShrink: 0 }}>
      <CircularProgress
        variant="determinate"
        enableTrackSlot
        color="success"
        size={size}
        thickness={5}
        value={rate}
        aria-label="達成率"
      />
      <Box sx={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {/* 残りがあるのに100%と表示しないよう、切り捨てる。 */}
        <Typography component="span" sx={{ fontSize: size * 0.26, fontWeight: "bold" }}>
          {Math.floor(rate)}%
        </Typography>
      </Box>
    </Box>
  );
}

export default ProgressCircle;
