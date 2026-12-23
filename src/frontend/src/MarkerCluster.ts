import { createElementObject, createPathComponent, extendContext } from "@react-leaflet/core";
import L from "leaflet";
import "leaflet.markercluster";
import "leaflet.markercluster/dist/MarkerCluster.css";
import type { ReactNode } from "react";

// Connects the Leaflet plugin to react-leaflet: the markers inside are added
// to the cluster group instead of the map.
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
