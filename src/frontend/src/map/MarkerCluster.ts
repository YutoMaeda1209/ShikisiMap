import { createElementObject, createPathComponent, extendContext } from "@react-leaflet/core";
import L from "leaflet";
import "leaflet.markercluster";
import "leaflet.markercluster/dist/MarkerCluster.css";
import type { ReactNode } from "react";

// Leafletのプラグインをreact-leafletで使えるようにする。
// 子のマーカーは、地図ではなくクラスタのグループに追加される。
const MarkerCluster = createPathComponent<L.MarkerClusterGroup, { children?: ReactNode }>((_, context) => {
  const group = L.markerClusterGroup({
    showCoverageOnHover: false,
    maxClusterRadius: 50,
    iconCreateFunction: (cluster) =>
      L.divIcon({ html: String(cluster.getChildCount()), className: "marker-cluster", iconSize: [40, 40] }),
  });
  return createElementObject(group, extendContext(context, { layerContainer: group }));
});

export default MarkerCluster;
