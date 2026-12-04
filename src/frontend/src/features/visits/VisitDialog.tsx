import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import { ApiError, type Spot, type Visit } from "../../lib/api";
import { formatDateTime, fromLocalInputValue, toLocalInputValue } from "../../lib/datetime";
import { DuplicateVisitError } from "./visitStore";
import { useVisits } from "./visitsContext";

const maxMemoLength = 1000;

function errorMessage(err: unknown): string {
  if (err instanceof DuplicateVisitError) {
    return "同じ日時の訪問記録がすでにあります。";
  }
  if (err instanceof ApiError && err.status === 401) {
    return "ログインの有効期限が切れました。ページを再読み込みしてください。";
  }
  if (err instanceof ApiError && err.status === 422) {
    return "入力内容を確認してください。未来の日時は記録できません。";
  }
  return "保存できませんでした。時間をおいてもう一度お試しください。";
}

type VisitFormProps = {
  initialVisitedAt: string;
  initialMemo: string;
  submitLabel: string;
  onSubmit: (visitedAt: string, memo: string | null) => Promise<void>;
  onCancel?: () => void;
};

function VisitForm({ initialVisitedAt, initialMemo, submitLabel, onSubmit, onCancel }: VisitFormProps) {
  const [visitedAt, setVisitedAt] = useState(initialVisitedAt);
  const [memo, setMemo] = useState(initialMemo);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const iso = fromLocalInputValue(visitedAt);
    if (!iso) {
      setError("訪問日時を入力してください。");
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      await onSubmit(iso, memo.trim() === "" ? null : memo);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Stack component="form" spacing={1.5} onSubmit={submit} sx={{ width: "100%" }}>
      <TextField
        label="訪問日時"
        type="datetime-local"
        size="small"
        required
        value={visitedAt}
        onChange={(e) => setVisitedAt(e.target.value)}
        slotProps={{
          inputLabel: { shrink: true },
          htmlInput: { max: toLocalInputValue(new Date(Date.now() + 24 * 60 * 60 * 1000)) },
        }}
      />
      <TextField
        label="メモ"
        helperText="自分だけが見られます"
        size="small"
        multiline
        minRows={2}
        value={memo}
        onChange={(e) => setMemo(e.target.value)}
        slotProps={{ htmlInput: { maxLength: maxMemoLength } }}
      />
      {error ? <Alert severity="error">{error}</Alert> : null}
      <Stack direction="row" spacing={1}>
        <Button type="submit" variant="contained" loading={isSaving}>
          {submitLabel}
        </Button>
        {onCancel ? (
          <Button onClick={onCancel} disabled={isSaving}>
            キャンセル
          </Button>
        ) : null}
      </Stack>
    </Stack>
  );
}

function VisitRow({ visit }: { visit: Visit }) {
  const { updateVisit, removeVisit } = useVisits();
  const [mode, setMode] = useState<"view" | "edit" | "confirmDelete">("view");
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    try {
      await removeVisit(visit.id);
    } catch (err) {
      setError(errorMessage(err));
      setMode("view");
    }
  }

  if (mode === "edit") {
    return (
      <ListItem disableGutters>
        <VisitForm
          initialVisitedAt={toLocalInputValue(new Date(visit.visitedAt))}
          initialMemo={visit.memo ?? ""}
          submitLabel="保存"
          onSubmit={async (visitedAt, memo) => {
            await updateVisit(visit.id, { visitedAt, memo });
            setMode("view");
          }}
          onCancel={() => setMode("view")}
        />
      </ListItem>
    );
  }

  return (
    <ListItem
      disableGutters
      sx={{ flexDirection: "column", alignItems: "stretch" }}
      secondaryAction={
        mode === "view" ? (
          <Stack direction="row">
            <IconButton aria-label="編集" onClick={() => setMode("edit")}>
              <EditIcon />
            </IconButton>
            <IconButton aria-label="削除" onClick={() => setMode("confirmDelete")}>
              <DeleteIcon />
            </IconButton>
          </Stack>
        ) : undefined
      }
    >
      <ListItemText
        primary={formatDateTime(visit.visitedAt)}
        secondary={visit.memo}
        sx={{ pr: mode === "view" ? 10 : 0 }}
        slotProps={{
          primary: { sx: { fontWeight: "bold" } },
          secondary: { sx: { whiteSpace: "pre-wrap", overflowWrap: "anywhere" } },
        }}
      />
      {mode === "confirmDelete" ? (
        <Alert
          severity="warning"
          action={
            <Stack direction="row">
              <Button color="error" size="small" onClick={remove}>
                削除する
              </Button>
              <Button color="inherit" size="small" onClick={() => setMode("view")}>
                キャンセル
              </Button>
            </Stack>
          }
        >
          この記録を削除しますか?
        </Alert>
      ) : null}
      {error ? <Alert severity="error">{error}</Alert> : null}
    </ListItem>
  );
}

type VisitDialogProps = {
  spot: Spot;
  onClose: () => void;
};

// Records a visit to the spot and lists the earlier ones.
function VisitDialog({ spot, onClose }: VisitDialogProps) {
  const { visits, addVisit, storage } = useVisits();
  const spotVisits = visits.filter((v) => v.spotId === spot.id);
  // Remounting the form after a save resets it to the current time.
  const [formKey, setFormKey] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle noWrap sx={{ pr: 6 }}>
        {spot.name}
      </DialogTitle>
      <IconButton aria-label="閉じる" onClick={onClose} sx={{ position: "absolute", right: 8, top: 8 }}>
        <CloseIcon />
      </IconButton>
      <DialogContent>
        <Stack spacing={2} divider={<Divider />}>
          <Stack spacing={1.5}>
            <Typography variant="subtitle2" component="h3" sx={{ fontWeight: "bold" }}>
              訪問を記録
            </Typography>
            {storage === "local" ? (
              <Alert severity="info">
                ログインしていないため、記録はこの端末にだけ保存されます。ログインするとアカウントに取り込めます。
              </Alert>
            ) : null}
            <VisitForm
              key={formKey}
              initialVisitedAt={toLocalInputValue(new Date())}
              initialMemo=""
              submitLabel="記録する"
              onSubmit={async (visitedAt, memo) => {
                const result = await addVisit({ spotId: spot.id, visitedAt, memo });
                setNotice(result.created.length === 0 ? "同じ日時の訪問記録がすでにあります。" : "記録しました。");
                setFormKey((k) => k + 1);
              }}
            />
            {notice ? <Alert severity="success">{notice}</Alert> : null}
          </Stack>
          <Stack>
            <Typography variant="subtitle2" component="h3" sx={{ fontWeight: "bold" }}>
              訪問履歴 ({spotVisits.length} 件)
            </Typography>
            {spotVisits.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                まだ記録がありません。
              </Typography>
            ) : (
              <List dense disablePadding>
                {spotVisits.map((visit) => (
                  <VisitRow key={visit.id} visit={visit} />
                ))}
              </List>
            )}
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}

export default VisitDialog;
