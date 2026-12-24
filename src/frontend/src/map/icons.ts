import L from "leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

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

export const spotIcon = createIcon(1, "");

export const spotIcons = {
  unvisited: createIcon(1, "marker-unvisited"),
  visited: createIcon(1, "marker-visited"),
  unvisitedSelected: createIcon(1.4, "marker-unvisited"),
  visitedSelected: createIcon(1.4, "marker-visited"),
};
