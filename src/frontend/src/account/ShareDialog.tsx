import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import { useState } from "react";
import type { Me } from "../api";

type ShareDialogProps = {
  me: Me;
  visitedCount: number;
  spotCount: number;
  onSave: (settings: Pick<Me, "displayName" | "profilePublic">) => void;
  onClose: () => void;
};

function hashName(name: string): string {
  return [...name].reduce((hash, char) => (hash * 31 + char.codePointAt(0)!) >>> 0, 0).toString(36);
}

function ShareDialog({ me, visitedCount, spotCount, onSave, onClose }: ShareDialogProps) {
  const [displayName, setDisplayName] = useState(me.displayName);
  const [profilePublic, setProfilePublic] = useState(me.profilePublic);
  // SNSはURLごとに画像を保存するので、画像に載る件数や表示名が変わったらURLも変える。
  const version = `${visitedCount}-${spotCount}-${hashName(me.displayName)}`;
  const shareUrl = `${window.location.origin}/?user=${me.id}&v=${version}`;

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>訪問記録の共有</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <DialogContentText>
            公開すると、リンクを知っている人が表示名と訪問済みスポットを見られます。
          </DialogContentText>
          <TextField
            label="表示名"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            slotProps={{ htmlInput: { maxLength: 50 } }}
          />
          <FormControlLabel
            control={<Switch checked={profilePublic} onChange={(_, checked) => setProfilePublic(checked)} />}
            label="公開する"
          />
          {me.profilePublic ? (
            <TextField
              label="共有リンク"
              value={shareUrl}
              onFocus={(event) => event.target.select()}
              slotProps={{ input: { readOnly: true } }}
            />
          ) : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>閉じる</Button>
        <Button
          variant="contained"
          disabled={displayName.trim() === ""}
          onClick={() => onSave({ displayName, profilePublic })}
        >
          保存
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default ShareDialog;
