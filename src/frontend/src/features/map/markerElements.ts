// DOM elements for the markers, drawn by Leaflet's divIcon. The look lives in
// MapView.css.
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { createElement, type ComponentType } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { Spot } from "../../lib/api";

export type SpotState = "unvisited" | "visited" | "closed";

export function spotState(spot: Spot, visitedSpotIds: ReadonlySet<string>): SpotState {
  // A closed spot looks closed whether or not it was visited.
  if (spot.isClosed) return "closed";
  return visitedSpotIds.has(spot.id) ? "visited" : "unvisited";
}

const svgNamespace = "http://www.w3.org/2000/svg";

// The pins are plain DOM elements owned by Leaflet, not React elements, so the
// Material Icons of the states are rendered once and their SVG markup copied.
// react-dom/server's renderToStaticMarkup would do the same, but would add its
// whole server renderer to the bundle.
function iconMarkup(icon: ComponentType): string {
  const container = document.createElement("div");
  const root = createRoot(container);
  flushSync(() => root.render(createElement(icon)));
  const markup = container.innerHTML;
  root.unmount();
  return markup;
}

const stateIconMarkup: Record<SpotState, string> = {
  unvisited: iconMarkup(PlayArrowIcon),
  visited: iconMarkup(CheckIcon),
  closed: iconMarkup(CloseIcon),
};

/** A teardrop pin, 28 x 36 px, with an icon for the state in its centre. */
export function createPinElement(): HTMLDivElement {
  const root = document.createElement("div");

  const ripple = document.createElement("span");
  ripple.className = "spotPinRipple";

  const svg = document.createElementNS(svgNamespace, "svg");
  svg.setAttribute("viewBox", "0 0 28 36");
  svg.setAttribute("width", "28");
  svg.setAttribute("height", "36");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(svgNamespace, "path");
  path.setAttribute("d", "M14 1C6.82 1 1 6.82 1 14c0 9.5 13 21 13 21s13-11.5 13-21C27 6.82 21.18 1 14 1z");
  path.setAttribute("fill", "currentColor");
  path.setAttribute("stroke", "#fff");
  path.setAttribute("stroke-width", "2");
  svg.appendChild(path);

  // Filled in by updatePinElement, as it depends on the state.
  const icon = document.createElement("span");
  icon.className = "spotPinIcon";

  root.append(ripple, svg, icon);
  return root;
}

export function updatePinElement(root: HTMLElement, state: SpotState, selected: boolean): void {
  if (!root.classList.contains(state)) {
    const icon = root.querySelector(".spotPinIcon");
    if (icon) icon.innerHTML = stateIconMarkup[state];
  }
  root.className = `spotPin ${state}${selected ? " selected" : ""}`;
}

/** The diameter of a cluster, in pixels, by the number of spots in it. */
export function clusterSize(count: number): number {
  return count < 10 ? 36 : count < 50 ? 44 : 54;
}

/**
 * A white disc with the number of spots, ringed in green by the share of
 * them that are visited.
 */
export function createClusterElement(count: number, visitedRatio: number): HTMLDivElement {
  const root = document.createElement("div");
  root.className = "spotCluster";
  root.style.setProperty("--size", `${clusterSize(count)}px`);
  root.style.setProperty("--visited", `${Math.round(visitedRatio * 100)}%`);

  const label = document.createElement("span");
  label.className = "spotClusterCount";
  label.textContent = String(count);
  root.appendChild(label);
  return root;
}
