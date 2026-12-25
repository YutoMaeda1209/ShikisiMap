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
  /** 訪問記録を表示しない場合はnull */
  displayName: string | null;
  visitedCount: number;
  spotCount: number;
  isShared: boolean;
  /** 確認中はnull */
  isLoggedIn: boolean | null;
  /** 管理者以外では省略する。 */
  onAddSpot?: () => void;
  onShare: () => void;
  onLogout: () => void;
  /** スポットの一覧 */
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
        ) : isLoggedIn === false ? (
          <>
            <Typography variant="body2" color="text.secondary">
              敷嶋てとらさんの動画に登場したスポットを地図で探せます。ログインすると訪れたスポットを記録し共有できます。
            </Typography>
            <Button variant="contained" href={loginUrl}>
              Googleでログイン
            </Button>
          </>
        ) : null}
        {onAddSpot ? (
          <Button startIcon={<AddIcon />} onClick={onAddSpot}>
            スポットを追加
          </Button>
        ) : null}
      </Stack>
      {children}
      <Stack direction="row" spacing={2} sx={{ p: 1, justifyContent: "center" }}>
        <Link href="/terms.html" variant="caption" color="text.secondary">
          利用規約
        </Link>
        <Link href="/privacy.html" variant="caption" color="text.secondary">
          プライバシーポリシー
        </Link>
        <Link href="/licenses.html" variant="caption" color="text.secondary">
          ライセンス
        </Link>
        <Link
          href="https://github.com/YutoMaeda1209/ShikisiMap"
          target="_blank"
          rel="noopener noreferrer"
          variant="caption"
          color="text.secondary"
        >
          GitHub
        </Link>
      </Stack>
    </>
  );
}

export default Sidebar;
