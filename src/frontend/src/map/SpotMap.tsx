import GlobalStyles from "@mui/material/GlobalStyles";
import L from "leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import "leaflet/dist/leaflet.css";
import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import type { Spot } from "../api";
import MarkerCluster from "./MarkerCluster";

function createIcon(scale: number, className: string) {
  const size = (width: number, height: number): [number, number] => [width * scale, height * scale];
  return L.icon({
    iconUrl: markerIcon,
    iconRetinaUrl: markerIcon2x,
    shadowUrl: markerShadow,
    iconSize: size(25, 41),
    iconAnchor: size(12, 41),
    shadowSize: size(41, 41),
    shadowAnchor: size(12, 41),
    tooltipAnchor: size(12, -28),
    className,
  });
}

const icons = {
  unvisited: createIcon(1, ""),
  visited: createIcon(1, "marker-visited"),
  unvisitedSelected: createIcon(1.4, ""),
  visitedSelected: createIcon(1.4, "marker-visited"),
};

type CurrentLocationProps = {
  /** Move to the current location once it is known. */
  follow: boolean;
};

function CurrentLocation({ follow }: CurrentLocationProps) {
  const [position, setPosition] = useState<L.LatLng | null>(null);
  const map = useMapEvents({
    locationfound(event) {
      if (position === null && follow) map.panTo(event.latlng);
      setPosition(event.latlng);
    },
  });

  useEffect(() => {
    map.locate({ watch: true });
    return () => {
      map.stopLocate();
    };
  }, [map]);

  return position ? (
    <CircleMarker
      center={position}
      radius={9}
      interactive={false}
      pathOptions={{ color: "#ffffff", weight: 3, fillColor: "#1a73e8", fillOpacity: 1 }}
    />
  ) : null;
}

function PanToSelected({ spot, offsetY }: { spot: Spot | null; offsetY: number }) {
  const map = useMap();
  useEffect(() => {
    if (!spot) return;
    const point = map.project([spot.lat, spot.lng]).add([0, offsetY]);
    map.panTo(map.unproject(point));
  }, [map, spot, offsetY]);
  return null;
}

function FitToSpots({ spots }: { spots: Spot[] }) {
  const map = useMap();
  const [isDone, setIsDone] = useState(false);
  useEffect(() => {
    if (isDone || spots.length === 0) return;
    map.fitBounds(L.latLngBounds(spots.map(({ lat, lng }) => [lat, lng])), { padding: [48, 48], maxZoom: 14 });
    map.once("moveend", () => setIsDone(true));
  }, [map, spots, isDone]);
  return null;
}

type SpotMarkerProps = {
  spot: Spot;
  isVisited: boolean;
  isSelected?: boolean;
  onSelect: (spotId: string) => void;
};

function SpotMarker({ spot, isVisited, isSelected = false, onSelect }: SpotMarkerProps) {
  const state = isVisited ? "visited" : "unvisited";
  return (
    <Marker
      position={[spot.lat, spot.lng]}
      icon={icons[isSelected ? (`${state}Selected` as const) : state]}
      zIndexOffset={isSelected ? 1000 : 0}
      alt={spot.name}
      eventHandlers={{ click: () => onSelect(spot.id) }}
    >
      <Tooltip>{spot.name}</Tooltip>
    </Marker>
  );
}

function ClickHandler({ onClick }: { onClick: () => void }) {
  useMapEvents({ click: onClick });
  return null;
}

type SpotMapProps = {
  spots: Spot[];
  selectedSpot: Spot | null;
  visitedSpotIds: Set<string>;
  onSelect: (spotId: string | null) => void;
  /** How far above the centre the selected spot is shown, in pixels. */
  selectedOffsetY: number;
  /** Off until it is known whether a spot is selected, which decides followLocation. */
  showLocation: boolean;
  followLocation: boolean;
  /** Start with all the spots in view. */
  fitToSpots: boolean;
};

function SpotMap({ spots, selectedSpot, visitedSpotIds, onSelect, selectedOffsetY, showLocation, followLocation, fitToSpots }: SpotMapProps) {
  return (
    <>
      <GlobalStyles
        styles={(theme) => ({
          ".marker-visited": { filter: "hue-rotate(260deg)" },
          ".marker-cluster": {
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: "50%",
            border: "2px solid #ffffff",
            boxShadow: theme.shadows[3],
            backgroundColor: theme.palette.primary.main,
            color: theme.palette.primary.contrastText,
            font: `bold 14px ${theme.typography.fontFamily}`,
          },
        })}
      />
      <MapContainer
        center={[35.676423, 139.650027]}
        zoom={14}
        zoomControl={false}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <MarkerCluster>
          {spots
            .filter((spot) => spot !== selectedSpot)
            .map((spot) => (
              <SpotMarker key={spot.id} spot={spot} isVisited={visitedSpotIds.has(spot.id)} onSelect={onSelect} />
            ))}
        </MarkerCluster>
        {/* Outside the clusters, so that the selected spot always stays visible. */}
        {selectedSpot && spots.includes(selectedSpot) ? (
          <SpotMarker
            key={selectedSpot.id}
            spot={selectedSpot}
            isVisited={visitedSpotIds.has(selectedSpot.id)}
            isSelected
            onSelect={onSelect}
          />
        ) : null}
        {fitToSpots ? <FitToSpots spots={spots} /> : null}
        {showLocation ? <CurrentLocation follow={followLocation} /> : null}
        <PanToSelected spot={selectedSpot} offsetY={selectedOffsetY} />
        <ClickHandler onClick={() => onSelect(null)} />
      </MapContainer>
    </>
  );
}

export default SpotMap;
