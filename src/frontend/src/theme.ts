import { createTheme } from "@mui/material/styles";

// MUI ships Material Design 2 defaults, so the Material Design 3 colour roles
// and shapes are set here.
const theme = createTheme({
  palette: {
    primary: { main: "#904a42", contrastText: "#ffffff" },
    secondary: { main: "#775652", contrastText: "#ffffff" },
    success: { main: "#3b6939" },
    error: { main: "#ba1a1a" },
    background: { default: "#fff8f7", paper: "#fff8f7" },
    text: { primary: "#231918", secondary: "#534341" },
    divider: "#d8c2bf",
  },
  typography: {
    fontFamily: 'system-ui, "Hiragino Sans", "Noto Sans JP", "Yu Gothic UI", sans-serif',
    button: { textTransform: "none" },
  },
  shape: { borderRadius: 12 },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 20 } },
    },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 28 } } },
  },
});

export default theme;
