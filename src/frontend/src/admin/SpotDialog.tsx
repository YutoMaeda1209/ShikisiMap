import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import ListItemButton from "@mui/material/ListItemButton";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import { deleteSpot, saveSpot, type Spot } from "../api";
import { searchAddress, type Place } from "./geocode";
import LocationPicker, { type Position } from "./LocationPicker";
import { formatYouTubeUrl, parseYouTubeUrl } from "./youtube";

type SpotDialogProps = {
  /** The spot to edit, or null to add one. */
  spot: Spot | null;
  /** Called with the ID of the spot, or null after it was deleted. */
  onSaved: (spotId: string | null) => Promise<void>;
  onClose: () => void;
};

function SpotDialog({ spot, onSaved, onClose }: SpotDialogProps) {
  const [name, setName] = useState(spot?.name ?? "");
  const [address, setAddress] = useState(spot?.address ?? "");
  const [position, setPosition] = useState<Position | null>(spot ? { lat: spot.lat, lng: spot.lng } : null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [videoUrls, setVideoUrls] = useState(spot?.appearances.map(formatYouTubeUrl) ?? [""]);
  const [isClosed, setIsClosed] = useState(spot?.isClosed ?? false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const appearances = videoUrls.map(parseYouTubeUrl).filter((appearance) => appearance !== null);
  const isValid =
    name.trim() !== "" &&
    address.trim() !== "" &&
    position !== null &&
    videoUrls.length > 0 &&
    appearances.length === videoUrls.length &&
    new Set(appearances.map(formatYouTubeUrl)).size === appearances.length;

  async function run(action: () => Promise<void>, message: string) {
    setIsBusy(true);
    setError(null);
    try {
      await action();
    } catch {
      setError(message);
    }
    setIsBusy(false);
  }

  const search = () =>
    run(async () => {
      const found = await searchAddress(address);
      setPlaces(found);
      // A position that is already set only changes when a candidate is chosen.
      if (found.length > 0) setPosition((prev) => prev ?? found[0]);
      else setError("住所が見つかりませんでした。地図を押して位置を指定してください。");
    }, "住所を検索できませんでした。地図を押して位置を指定してください。");

  const save = () =>
    run(async () => {
      if (!position) return;
      const { lat, lng } = position;
      const saved = await saveSpot(spot?.id ?? null, { name, address, lat, lng, isClosed, appearances });
      await onSaved(saved.id);
    }, "スポットを保存できませんでした。");

  const remove = (id: string) =>
    run(async () => {
      setIsConfirmingDelete(false);
      if (await deleteSpot(id)) await onSaved(null);
      else setError("訪問記録があるため削除できません。閉業した場合は「閉業」に切り替えてください。");
    }, "スポットを削除できませんでした。");

  return (
    <Dialog open onClose={isBusy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>{spot ? "スポットを編集" : "スポットを追加"}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            label="スポット名"
            value={name}
            onChange={(event) => setName(event.target.value)}
            slotProps={{ htmlInput: { maxLength: 200 } }}
          />
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <TextField
              label="住所"
              fullWidth
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 200 } }}
            />
            <Button onClick={search} disabled={isBusy || address.trim() === ""} sx={{ flexShrink: 0 }}>
              位置を検索
            </Button>
          </Stack>
          {places.length > 0 ? (
            <Stack>
              <Typography variant="body2" color="text.secondary">
                検索結果を押すと、その位置に移動します。
              </Typography>
              {places.map((place) => (
                <ListItemButton
                  key={`${place.title}-${place.lat}-${place.lng}`}
                  dense
                  selected={place === position}
                  onClick={() => setPosition(place)}
                >
                  {place.title}
                </ListItemButton>
              ))}
            </Stack>
          ) : null}
          <LocationPicker position={position} onChange={setPosition} />
          <Typography variant="body2" color="text.secondary">
            地図を押すか、ピンを動かして位置を調整できます。
          </Typography>
          {videoUrls.map((url, index) => {
            const isInvalid = url !== "" && parseYouTubeUrl(url) === null;
            return (
              <Stack key={index} direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <TextField
                  label="YouTubeのURL (開始時間付き)"
                  fullWidth
                  value={url}
                  error={isInvalid}
                  helperText={isInvalid ? "動画のURLを読み取れません。" : undefined}
                  onChange={(event) => setVideoUrls(videoUrls.with(index, event.target.value))}
                />
                {videoUrls.length > 1 ? (
                  <IconButton aria-label="動画を外す" onClick={() => setVideoUrls(videoUrls.toSpliced(index, 1))}>
                    <DeleteIcon />
                  </IconButton>
                ) : null}
              </Stack>
            );
          })}
          <Button startIcon={<AddIcon />} onClick={() => setVideoUrls([...videoUrls, ""])} sx={{ alignSelf: "start" }}>
            動画を追加
          </Button>
          <FormControlLabel
            control={<Switch checked={isClosed} onChange={(_, checked) => setIsClosed(checked)} />}
            label="閉業"
          />
          {error ? <Alert severity="error">{error}</Alert> : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        {spot ? (
          <Button color="error" disabled={isBusy} onClick={() => setIsConfirmingDelete(true)} sx={{ mr: "auto" }}>
            削除
          </Button>
        ) : null}
        <Button disabled={isBusy} onClick={onClose}>
          キャンセル
        </Button>
        <Button variant="contained" disabled={isBusy || !isValid} onClick={save}>
          保存
        </Button>
      </DialogActions>
      {spot ? (
        <Dialog open={isConfirmingDelete} onClose={() => setIsConfirmingDelete(false)}>
          <DialogTitle>「{spot.name}」を削除しますか？</DialogTitle>
          <DialogActions>
            <Button onClick={() => setIsConfirmingDelete(false)}>キャンセル</Button>
            <Button color="error" onClick={() => remove(spot.id)}>
              削除する
            </Button>
          </DialogActions>
        </Dialog>
      ) : null}
    </Dialog>
  );
}

export default SpotDialog;
