import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import GoogleIcon from "@mui/icons-material/Google";
import LogoutIcon from "@mui/icons-material/Logout";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import { profileUrl } from "../../lib/route";
import { useMapData } from "../spots/mapDataContext";
import { downloadBlob, exportAccountVisits, exportLocalVisits, type ExportFormat } from "../visits/visitStore";
import { useVisits } from "../visits/visitsContext";
import { useAuth } from "./authContext";

const maxDisplayNameLength = 50;

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <Typography variant="subtitle2" component="h3" sx={{ fontWeight: "bold" }}>
      {children}
    </Typography>
  );
}

function ExportSection() {
  const { visits, storage } = useVisits();
  const { allSpots } = useMapData();
  const [error, setError] = useState<string | null>(null);

  async function exportVisits(format: ExportFormat) {
    setError(null);
    try {
      const blob = storage === "account" ? await exportAccountVisits(format) : exportLocalVisits(format, allSpots);
      downloadBlob(blob, `shikisimap-visits.${format}`);
    } catch {
      setError("エクスポートできませんでした。");
    }
  }

  return (
    <Stack spacing={1}>
      <SectionTitle>訪問記録のエクスポート</SectionTitle>
      <Typography variant="body2" color="text.secondary">
        {storage === "account" ? "アカウント" : "この端末"}の訪問記録 {visits.length} 件をファイルに保存します。
      </Typography>
      <Stack direction="row" spacing={1}>
        {(["csv", "json"] as const).map((format) => (
          <Button
            key={format}
            variant="outlined"
            size="small"
            startIcon={<DownloadIcon />}
            onClick={() => exportVisits(format)}
            disabled={visits.length === 0}
          >
            {format.toUpperCase()}
          </Button>
        ))}
      </Stack>
      {error ? <Alert severity="error">{error}</Alert> : null}
    </Stack>
  );
}

/** Lets a signed-in user import or discard the records kept in this browser. */
export function LocalImportSection({ onDone }: { onDone?: () => void }) {
  const { localImportCount, importLocal, discardLocal } = useVisits();
  const [state, setState] = useState<"idle" | "busy" | "confirmDiscard">("idle");
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  async function runImport() {
    setState("busy");
    try {
      const result = await importLocal();
      setMessage({
        text:
          `${result.created.length} 件を取り込みました。` +
          (result.skipped > 0 ? `${result.skipped} 件は登録済みのため取り込みませんでした。` : ""),
        isError: false,
      });
      onDone?.();
    } catch {
      // A record of a spot that no longer exists makes the server refuse all of them.
      setMessage({ text: "取り込めませんでした。記録はこの端末に残っています。", isError: true });
    } finally {
      setState("idle");
    }
  }

  const result = message ? <Alert severity={message.isError ? "error" : "success"}>{message.text}</Alert> : null;
  if (localImportCount === 0) return result;

  return (
    <Stack spacing={1}>
      <Typography variant="body2">
        この端末にログイン前の訪問記録が {localImportCount} 件あります。アカウントに取り込みますか?
      </Typography>
      {state === "confirmDiscard" ? (
        <Alert
          severity="warning"
          action={
            <Stack direction="row">
              <Button
                color="error"
                size="small"
                onClick={() => {
                  discardLocal();
                  setState("idle");
                  onDone?.();
                }}
              >
                破棄する
              </Button>
              <Button color="inherit" size="small" onClick={() => setState("idle")}>
                キャンセル
              </Button>
            </Stack>
          }
        >
          この端末の記録を破棄しますか? 元に戻せません。
        </Alert>
      ) : (
        <Stack direction="row" spacing={1}>
          <Button variant="contained" onClick={runImport} loading={state === "busy"}>
            取り込む
          </Button>
          <Button color="error" onClick={() => setState("confirmDiscard")} disabled={state === "busy"}>
            破棄する
          </Button>
        </Stack>
      )}
      {result}
    </Stack>
  );
}

function ProfileSection() {
  const { me, updateMe } = useAuth();
  const [displayName, setDisplayName] = useState(me?.displayName ?? "");
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  if (!me) return null;

  async function save(patch: Parameters<typeof updateMe>[0], done: string) {
    setIsSaving(true);
    setMessage(null);
    try {
      await updateMe(patch);
      setMessage({ text: done, isError: false });
    } catch {
      setMessage({ text: "保存できませんでした。", isError: true });
    } finally {
      setIsSaving(false);
    }
  }

  const trimmed = displayName.trim();
  const url = profileUrl(me.id);

  return (
    <Stack spacing={1.5}>
      <Typography variant="body2" color="text.secondary">
        {me.email}
      </Typography>
      <Stack
        component="form"
        direction="row"
        spacing={1}
        sx={{ alignItems: "flex-start" }}
        onSubmit={(event) => {
          event.preventDefault();
          void save({ displayName: trimmed }, "表示名を保存しました。");
        }}
      >
        <TextField
          label="表示名"
          helperText="公開プロフィールに表示されます"
          size="small"
          fullWidth
          required
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          slotProps={{ htmlInput: { maxLength: maxDisplayNameLength } }}
        />
        <Button
          type="submit"
          variant="outlined"
          disabled={isSaving || trimmed === "" || trimmed === me.displayName}
          sx={{ flexShrink: 0, mt: 0.25 }}
        >
          保存
        </Button>
      </Stack>
      <FormControlLabel
        control={
          <Switch
            checked={me.profilePublic}
            disabled={isSaving}
            onChange={(e) =>
              void save(
                { profilePublic: e.target.checked },
                e.target.checked ? "プロフィールを公開しました。" : "プロフィールを非公開にしました。"
              )
            }
          />
        }
        label="プロフィールを公開する"
      />
      {me.profilePublic ? (
        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
          表示名と訪問済みスポットの一覧が公開されます (訪問日時とメモは公開されません)。
          <br />
          <Link href={url} target="_blank" rel="noopener noreferrer">
            {url}
          </Link>
        </Typography>
      ) : (
        <Typography variant="body2" color="text.secondary">
          公開すると、表示名と訪問済みスポットの一覧を URL で共有できます。
        </Typography>
      )}
      {message ? <Alert severity={message.isError ? "error" : "success"}>{message.text}</Alert> : null}
    </Stack>
  );
}

function SessionSection({ onClose }: { onClose: () => void }) {
  const { logout, deleteAccount } = useAuth();
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>, failure: string) {
    setError(null);
    try {
      await action();
      onClose();
    } catch {
      setError(failure);
    }
  }

  return (
    <Stack spacing={1}>
      {isConfirmingDelete ? (
        <Alert
          severity="warning"
          action={
            <Stack direction="row">
              <Button color="error" size="small" onClick={() => run(deleteAccount, "アカウントを削除できませんでした。")}>
                削除する
              </Button>
              <Button color="inherit" size="small" onClick={() => setIsConfirmingDelete(false)}>
                キャンセル
              </Button>
            </Stack>
          }
        >
          アカウントと、アカウントに保存した訪問記録をすべて削除します。元に戻せません。
        </Alert>
      ) : (
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<LogoutIcon />} onClick={() => run(logout, "ログアウトできませんでした。")}>
            ログアウト
          </Button>
          <Button color="error" startIcon={<DeleteIcon />} onClick={() => setIsConfirmingDelete(true)}>
            アカウントを削除
          </Button>
        </Stack>
      )}
      {error ? <Alert severity="error">{error}</Alert> : null}
    </Stack>
  );
}

type AccountDialogProps = {
  open: boolean;
  onClose: () => void;
};

// The user menu: login when signed out, and the account settings when signed in.
function AccountDialog({ open, onClose }: AccountDialogProps) {
  const { me, login } = useAuth();

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ pr: 6 }}>{me ? "アカウント" : "ログイン"}</DialogTitle>
      <IconButton aria-label="閉じる" onClick={onClose} sx={{ position: "absolute", right: 8, top: 8 }}>
        <CloseIcon />
      </IconButton>
      <DialogContent>
        {/* The dialog unmounts its content when closed, so the forms start from the saved values. */}
        <Stack spacing={2} divider={<Divider />}>
            {me ? (
              <ProfileSection />
            ) : (
              <Stack spacing={1.5}>
                <Typography variant="body2">
                  ログインすると、訪問記録をアカウントに保存して複数の端末で見られます。ログインしなくても、記録はこの端末に保存できます。
                </Typography>
                <Button variant="contained" startIcon={<GoogleIcon />} onClick={login}>
                  Google でログイン
                </Button>
              </Stack>
            )}
            {me ? (
              <Stack spacing={2}>
                <LocalImportSection />
                <ExportSection />
              </Stack>
            ) : (
              <ExportSection />
            )}
            {me ? <SessionSection onClose={onClose} /> : null}
          </Stack>
      </DialogContent>
    </Dialog>
  );
}

export default AccountDialog;
