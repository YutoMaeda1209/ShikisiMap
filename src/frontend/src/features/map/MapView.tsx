import "leaflet/dist/leaflet.css";
import { AttributionControl, MapContainer, TileLayer, useMapEvents } from "react-leaflet";
import CurrentLocationMarker from "./CurrentLocationMarker";
import "./MapView.css";
import SpotMarkers from "./SpotMarkers";

const defaultCenter: [number, number] = [35.676423, 139.650027];

// A click on the map itself, not on a marker.
function MapClickHandler({ onClick }: { onClick: () => void }) {
  useMapEvents({ click: onClick });
  return null;
}

type MapViewProps = {
  /** Called on a click on the map itself, not on a marker. */
  onMapClick?: () => void;
  /**
   * Part of the map's height, from the bottom, that something covers (the
   * bottom sheet). The selected spot is centred in the part above it.
   */
  bottomInset?: number;
};

function MapView({ onMapClick, bottomInset = 0 }: MapViewProps) {
  return (
    <MapContainer
      style={{ height: "100%", width: "100%" }}
      center={defaultCenter}
      zoom={14}
      zoomControl={false}
      attributionControl={false}
    >
      {/* At the top, where the bar and the sheets at the bottom do not cover it. */}
      <AttributionControl position="topright" />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <SpotMarkers bottomInset={bottomInset} />
      <CurrentLocationMarker />
      {onMapClick ? <MapClickHandler onClick={onMapClick} /> : null}
    </MapContainer>
  );
}

export default MapView;
