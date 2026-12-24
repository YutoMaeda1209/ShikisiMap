import AddIcon from "@mui/icons-material/Add";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";
import { loginUrl } from "./api";
import logo from "./assets/img/logo.webp";

type SidebarProps = {
  /** Null when no visits are shown. */
  displayName: string | null;
  visitedCount: number;
  spotCount: number;
  isShared: boolean;
  isLoggedIn: boolean;
  /** Left out for everyone but the admin. */
  onAddSpot?: () => void;
  onShare: () => void;
  onLogout: () => void;
  /** The list of spots. */
  children: ReactNode;
};

function Sidebar({ displayName, visitedCount, spotCount, isShared, isLoggedIn, onAddSpot, onShare, onLogout, children }: SidebarProps) {
  return (
    <>
      <Stack spacing={1} sx={{ p: 2, alignItems: "center" }}>
        <Box component="img" src={logo} alt="ShikisiMap" sx={{ maxWidth: "100%", maxHeight: 72 }} />
        <Typography variant="subtitle1" component="h1">
          非公式 敷嶋てとら 聖地巡礼マップ
        </Typography>
        {displayName !== null ? (
          <Typography variant="body2" color="text.secondary">
            {displayName}さん: {visitedCount} / {spotCount} 件訪問済み
          </Typography>
        ) : null}
        {isShared ? (
          <Button href="/">自分の地図を開く</Button>
        ) : isLoggedIn ? (
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" onClick={onShare}>
              共有
            </Button>
            <Button onClick={onLogout}>ログアウト</Button>
          </Stack>
        ) : (
          <Button variant="contained" href={loginUrl}>
            Googleでログイン
          </Button>
        )}
        {onAddSpot ? (
          <Button startIcon={<AddIcon />} onClick={onAddSpot}>
            スポットを追加
          </Button>
        ) : null}
      </Stack>
      {children}
      <Link href="/licenses.html" variant="caption" color="text.secondary" sx={{ p: 1, textAlign: "center" }}>
        ライセンス
      </Link>
    </>
  );
}

export default Sidebar;
