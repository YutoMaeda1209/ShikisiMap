import type { LatLng } from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { spotIcon } from "../map/icons";
import type { Position } from "./position";

type LocationPickerProps = {
  position: Position | null;
  onChange: (position: Position) => void;
};

// 小数点以下6桁で約10cmの精度がある。
function toPosition(latLng: LatLng): Position {
  const { lat, lng } = latLng.wrap();
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

function ClickHandler({ onChange }: Pick<LocationPickerProps, "onChange">) {
  useMapEvents({ click: ({ latlng }) => onChange(toPosition(latlng)) });
  return null;
}

function ShowPosition({ lat, lng }: Position) {
  const map = useMap();
  useEffect(() => {
    // 位置を調整しやすい大きさまで拡大する。
    if (map.getZoom() < 14 || !map.getBounds().contains([lat, lng])) map.setView([lat, lng], 16);
  }, [map, lat, lng]);
  return null;
}

/** クリックまたはピンのドラッグで位置を指定する地図 */
function LocationPicker({ position, onChange }: LocationPickerProps) {
  return (
    <MapContainer
      center={position ?? [35.676423, 139.650027]}
      zoom={position ? 16 : 10}
      style={{ height: 260, borderRadius: 12 }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <ClickHandler onChange={onChange} />
      {position ? (
        <>
          <Marker
            position={position}
            icon={spotIcon}
            draggable
            eventHandlers={{
              dragend: ({ target }) => onChange(toPosition(target.getLatLng())),
            }}
          />
          <ShowPosition lat={position.lat} lng={position.lng} />
        </>
      ) : null}
    </MapContainer>
  );
}

export default LocationPicker;
