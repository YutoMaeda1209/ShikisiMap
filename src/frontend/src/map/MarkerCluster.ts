import { createElementObject, createPathComponent, extendContext } from "@react-leaflet/core";
import L from "leaflet";
import "leaflet.markercluster";
import "leaflet.markercluster/dist/MarkerCluster.css";
import type { ReactNode } from "react";
import { spotIcons } from "./icons";

type MarkerClusterProps = {
  /** 件数を「訪問済み/全体」の形で表示する。 */
  showVisited: boolean;
  children?: ReactNode;
};

function createVisitedIcon(cluster: L.MarkerCluster) {
  const visitedCount = cluster.getAllChildMarkers().filter((marker) => marker.options.icon === spotIcons.visited).length;
  return L.divIcon({
    html: `${visitedCount}/${cluster.getChildCount()}`,
    className: `marker-cluster marker-cluster-${visitedCount > 0 ? "visited" : "unvisited"}`,
    iconSize: [48, 48],
  });
}

// Leafletのプラグインをreact-leafletで使えるようにする。
// 子のマーカーは、地図ではなくクラスタのグループに追加される。
const MarkerCluster = createPathComponent<L.MarkerClusterGroup, MarkerClusterProps>(({ showVisited }, context) => {
  const group = L.markerClusterGroup({
    showCoverageOnHover: false,
    maxClusterRadius: 50,
    iconCreateFunction: showVisited
      ? createVisitedIcon
      : (cluster) =>
          L.divIcon({ html: String(cluster.getChildCount()), className: "marker-cluster", iconSize: [40, 40] }),
  });
  return createElementObject(group, extendContext(context, { layerContainer: group }));
});

export default MarkerCluster;
