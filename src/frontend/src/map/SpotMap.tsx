import GlobalStyles from "@mui/material/GlobalStyles";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import type { Spot } from "../api";
import { spotIcons } from "./icons";
import MarkerCluster from "./MarkerCluster";

/** 現在地や選択したスポットの周辺を見せるときの縮尺 */
const detailZoom = 14;

type CurrentLocationProps = {
  /** 現在地が分かったら、そこへ移動する。 */
  follow: boolean;
};

function CurrentLocation({ follow }: CurrentLocationProps) {
  const [position, setPosition] = useState<L.LatLng | null>(null);
  const map = useMapEvents({
    locationfound(event) {
      if (position === null && follow) map.setView(event.latlng, Math.max(map.getZoom(), detailZoom));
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

type PanToSelectedProps = {
  spot: Spot | null;
  offsetY: number;
  /** 地図上で選んだ場合は、見ている縮尺を変えない。 */
  keepZoom: boolean;
};

function PanToSelected({ spot, offsetY, keepZoom }: PanToSelectedProps) {
  const map = useMap();
  useEffect(() => {
    if (!spot) return;
    const zoom = keepZoom ? map.getZoom() : Math.max(map.getZoom(), detailZoom);
    const point = map.project([spot.lat, spot.lng], zoom).add([0, offsetY]);
    map.setView(map.unproject(point, zoom), zoom);
  }, [map, spot, offsetY, keepZoom]);
  return null;
}

function FitToSpots({ spots, paddingTop }: { spots: Spot[]; paddingTop: number }) {
  const map = useMap();
  const [isDone, setIsDone] = useState(false);
  useEffect(() => {
    if (isDone || spots.length === 0) return;
    map.fitBounds(L.latLngBounds(spots.map(({ lat, lng }) => [lat, lng])), {
      paddingTopLeft: [48, paddingTop],
      paddingBottomRight: [48, 48],
      maxZoom: detailZoom,
    });
    map.once("moveend", () => setIsDone(true));
  }, [map, spots, paddingTop, isDone]);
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
      icon={spotIcons[isSelected ? (`${state}Selected` as const) : state]}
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
  /** 選択中のスポットを地図の中心からどれだけ上に表示するか (px) */
  selectedOffsetY: number;
  /** followLocationが決まるまで、つまりスポットの選択状態が確定するまではfalseにする。 */
  showLocation: boolean;
  followLocation: boolean;
  /** これらのスポットが収まる範囲を表示する。fitKeyが変わるたびに移動し直す。 */
  fitSpots: Spot[];
  fitKey: number;
  /** 地図の上端に重なる表示を避けるための余白 (px) */
  fitPaddingTop: number;
  /** 訪問済みのスポットを目立たせ、未訪問は薄く表示する。 */
  isShared: boolean;
};

function SpotMap({ spots, selectedSpot, visitedSpotIds, onSelect, selectedOffsetY, showLocation, followLocation, fitSpots, fitKey, fitPaddingTop, isShared }: SpotMapProps) {
  /** 最後に地図上で選んだスポットのID */
  const [clickedId, setClickedId] = useState<string | null>(null);
  const selectOnMap = (spotId: string | null) => {
    setClickedId(spotId);
    onSelect(spotId);
  };

  return (
    <>
      <GlobalStyles
        styles={(theme) => ({
          ".marker-visited": { filter: "hue-rotate(260deg)" },
          // opacityはLeafletがstyle属性で上書きするので、filterで薄くする。
          ".marker-unvisited": isShared ? { filter: "grayscale(1) opacity(0.5)" } : {},
          ".marker-cluster": {
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: "50%",
            border: "2px solid #ffffff",
            boxShadow: theme.shadows[3],
            backgroundColor: theme.palette.primary.light,
            color: theme.palette.text.primary,
            font: `bold 14px ${theme.typography.fontFamily}`,
          },
          ".marker-cluster-visited": {
            backgroundColor: theme.palette.success.main,
            color: theme.palette.success.contrastText,
            fontSize: 12,
          },
          ".marker-cluster-unvisited": { backgroundColor: theme.palette.grey[300], color: theme.palette.grey[700], fontSize: 12 },
        })}
      />
      <MapContainer
        // スマートフォンの幅でも、北海道から九州までが収まる範囲
        center={[37.5, 137]}
        zoom={5}
        zoomControl={false}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <MarkerCluster showVisited={isShared}>
          {spots
            .filter((spot) => spot !== selectedSpot)
            .map((spot) => (
              <SpotMarker key={spot.id} spot={spot} isVisited={visitedSpotIds.has(spot.id)} onSelect={selectOnMap} />
            ))}
        </MarkerCluster>
        {/* 選択中のスポットが常に見えるよう、クラスタには含めない。 */}
        {selectedSpot && spots.includes(selectedSpot) ? (
          <SpotMarker
            key={selectedSpot.id}
            spot={selectedSpot}
            isVisited={visitedSpotIds.has(selectedSpot.id)}
            isSelected
            onSelect={selectOnMap}
          />
        ) : null}
        <FitToSpots key={fitKey} spots={fitSpots} paddingTop={fitPaddingTop} />
        {showLocation ? <CurrentLocation follow={followLocation} /> : null}
        <PanToSelected spot={selectedSpot} offsetY={selectedOffsetY} keepZoom={selectedSpot?.id === clickedId} />
        <ClickHandler onClick={() => selectOnMap(null)} />
      </MapContainer>
    </>
  );
}

export default SpotMap;
