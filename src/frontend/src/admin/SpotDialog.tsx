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
import LocationPicker from "./LocationPicker";
import { formatPosition, parseCoordinate, parsePair, parsePosition, type PositionInput } from "./position";
import { formatYouTubeUrl, parseYouTubeUrl } from "./youtube";

type SpotDialogProps = {
  /** 編集するスポット。追加の場合はnull */
  spot: Spot | null;
  /** 保存したスポットのIDを渡す。削除した場合はnull */
  onSaved: (spotId: string | null) => Promise<void>;
  onClose: () => void;
};

function SpotDialog({ spot, onSaved, onClose }: SpotDialogProps) {
  const [name, setName] = useState(spot?.name ?? "");
  const [address, setAddress] = useState(spot?.address ?? "");
  const [positionInput, setPositionInput] = useState<PositionInput>(spot ? formatPosition(spot) : { lat: "", lng: "" });
  const [places, setPlaces] = useState<Place[]>([]);
  const [videoUrls, setVideoUrls] = useState(spot?.appearances.map(formatYouTubeUrl) ?? [""]);
  const [isClosed, setIsClosed] = useState(spot?.isClosed ?? false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const position = parsePosition(positionInput);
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
      // 設定済みの位置は、候補が選ばれるまで変えない。
      if (found.length > 0) setPositionInput((prev) => (parsePosition(prev) ? prev : formatPosition(found[0])));
      else setError("住所が見つかりませんでした。緯度と経度を入力するか、地図を押してください。");
    }, "住所を検索できませんでした。緯度と経度を入力するか、地図を押してください。");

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
          <Stack direction="row" spacing={1} sx={{ alignItems: "flex-start" }}>
            <TextField
              label="住所"
              fullWidth
              helperText="国内は都道府県から入力 (ない場合は海外扱い)"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 200 } }}
            />
            <Button onClick={search} disabled={isBusy || address.trim() === ""} sx={{ flexShrink: 0, height: 56 }}>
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
                  selected={place.lat === position?.lat && place.lng === position.lng}
                  onClick={() => setPositionInput(formatPosition(place))}
                >
                  {place.title}
                </ListItemButton>
              ))}
            </Stack>
          ) : null}
          <Stack direction="row" spacing={1}>
            {([
              ["lat", "緯度", 90],
              ["lng", "経度", 180],
            ] as const).map(([key, label, limit]) => {
              const value = positionInput[key];
              const isInvalid = value !== "" && parseCoordinate(value, limit) === null;
              return (
                <TextField
                  key={key}
                  label={label}
                  fullWidth
                  value={value}
                  error={isInvalid}
                  helperText={isInvalid ? `-${limit}から${limit}までの数値を入力してください。` : undefined}
                  onChange={(event) => {
                    const text = event.target.value;
                    setPositionInput(parsePair(text) ?? { ...positionInput, [key]: text });
                  }}
                />
              );
            })}
          </Stack>
          <LocationPicker position={position} onChange={(next) => setPositionInput(formatPosition(next))} />
          <Typography variant="body2" color="text.secondary">
            地図を押すか、ピンを動かしても位置を指定できます。「緯度, 経度」の形で貼り付けると、両方の欄に入ります。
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
