import type { Spot } from "../api";

export type SpotFilter = {
  query: string;
  visit: "all" | "visited" | "unvisited";
};

export function filterSpots(spots: Spot[], filter: SpotFilter, visitedSpotIds: Set<string>): Spot[] {
  const query = filter.query.trim().toLowerCase();
  return spots.filter(
    (spot) =>
      (filter.visit === "all" || visitedSpotIds.has(spot.id) === (filter.visit === "visited")) &&
      (spot.name.toLowerCase().includes(query) || spot.address.toLowerCase().includes(query))
  );
}
