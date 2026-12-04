import { createTheme } from "@mui/material/styles";

// The marker colours of spec §5, shared by the pins and the rest of the UI.
export const stateColors = {
  unvisited: "#e5533d",
  visited: "#2e9e5b",
  closed: "#9aa0a6",
} as const;

const theme = createTheme({
  palette: {
    primary: { main: "#202124" },
    secondary: { main: stateColors.unvisited },
    success: { main: stateColors.visited },
  },
  typography: {
    fontFamily: [
      "system-ui",
      "-apple-system",
      '"Hiragino Sans"',
      '"Noto Sans JP"',
      '"Yu Gothic UI"',
      "sans-serif",
    ].join(","),
  },
  shape: { borderRadius: 10 },
  components: {
    // The default upper case turns "Google" into "GOOGLE".
    MuiButton: { styleOverrides: { root: { textTransform: "none" } } },
    MuiToggleButton: { styleOverrides: { root: { textTransform: "none" } } },
  },
});

export default theme;
