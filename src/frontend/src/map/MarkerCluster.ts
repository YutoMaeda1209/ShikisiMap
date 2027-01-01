import { createElementObject, createPathComponent, extendContext } from "@react-leaflet/core";
import L from "leaflet";
import { MarkerClusterGroup, type MarkerCluster as Cluster } from "leaflet.markercluster";
import type { ReactNode } from "react";
import { spotIcons } from "./icons";

type MarkerClusterProps = {
  /** 件数を「訪問済み/全体」の形で表示する。 */
  showVisited: boolean;
  children?: ReactNode;
};

function countVisited(cluster: Cluster) {
  return cluster.getAllChildMarkers().filter((marker) => marker.options.icon === spotIcons.visited).length;
}

function createVisitedIcon(cluster: Cluster) {
  const visitedCount = countVisited(cluster);
  return L.divIcon({
    html: `${visitedCount}/${cluster.getChildCount()}`,
    className: `marker-cluster marker-cluster-${visitedCount > 0 ? "visited" : "unvisited"}`,
    iconSize: [48, 48],
  });
}

// Leafletのプラグインをreact-leafletで使えるようにする。
// 子のマーカーは、地図ではなくクラスタのグループに追加される。
const MarkerCluster = createPathComponent<L.FeatureGroup, MarkerClusterProps>(({ showVisited }, context) => {
  // 同梱の型はLeaflet 2.0向けで、1.9の型と合わない。
  const group = new MarkerClusterGroup({
    showCoverageOnHover: false,
    maxClusterRadius: 50,
    clusterLabel: (cluster) =>
      showVisited
        ? `${cluster.getChildCount()}件中${countVisited(cluster)}件訪問済み`
        : `${cluster.getChildCount()}件のスポット`,
    iconCreateFunction: showVisited
      ? createVisitedIcon
      : (cluster) =>
          L.divIcon({ html: String(cluster.getChildCount()), className: "marker-cluster", iconSize: [40, 40] }),
  }) as unknown as L.FeatureGroup;
  return createElementObject(group, extendContext(context, { layerContainer: group }));
});

export default MarkerCluster;
