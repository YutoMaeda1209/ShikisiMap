import { createTheme } from "@mui/material/styles";

// 色は敷嶋てとらのYouTube、BOOTH、FANBOXの画像に合わせている。
// MUIの初期値はMaterial Design 2なので、Material Design 3の配色と形をここで指定する。
const theme = createTheme({
  palette: {
    // ロゴのオレンジ (light) は文字には薄すぎるので、同じ色味を暗くした色をmainにする。
    primary: { light: "#db8515", main: "#a35800", dark: "#7a4200", contrastText: "#ffffff" },
    secondary: { main: "#626060", contrastText: "#ffffff" },
    success: { main: "#3b6939" },
    error: { main: "#ba1a1a" },
    background: { default: "#fafafa", paper: "#fafafa" },
    text: { primary: "#232323", secondary: "#626060" },
    divider: "#d5d2d0",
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
