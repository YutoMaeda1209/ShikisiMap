import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { spotIcon } from "../map/icons";

export type Position = { lat: number; lng: number };

type LocationPickerProps = {
  position: Position | null;
  onChange: (position: Position) => void;
};

function ClickHandler({ onChange }: Pick<LocationPickerProps, "onChange">) {
  useMapEvents({ click: ({ latlng }) => onChange({ lat: latlng.lat, lng: latlng.wrap().lng }) });
  return null;
}

function ShowPosition({ position }: { position: Position }) {
  const map = useMap();
  useEffect(() => {
    // Zoom in far enough to adjust the position.
    if (map.getZoom() < 14 || !map.getBounds().contains(position)) map.setView(position, 16);
  }, [map, position]);
  return null;
}

/** A map to set a position on, by clicking it or dragging the marker. */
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
              dragend: ({ target }) => {
                const { lat, lng } = target.getLatLng().wrap();
                onChange({ lat, lng });
              },
            }}
          />
          <ShowPosition position={position} />
        </>
      ) : null}
    </MapContainer>
  );
}

export default LocationPicker;
