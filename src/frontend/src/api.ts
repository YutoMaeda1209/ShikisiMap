export type Spot = {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  isClosed: boolean;
  appearances: { youtubeId: string; timestamp: number }[];
};

export type Profile = {
  displayName: string;
  visitedSpotIds: string[];
};

export type Me = Profile & {
  id: string;
  profilePublic: boolean;
  isAdmin: boolean;
};

export const loginUrl = "/api/auth/google/login";

async function request(path: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(`/api${path}`, init);
  if (!res.ok) throw new Error(`${init?.method ?? "GET"} ${path}: ${res.status}`);
  return res;
}

export async function fetchSpots(): Promise<Spot[]> {
  return (await request("/spots")).json();
}

export async function fetchProfile(userId: string): Promise<Profile> {
  return (await request(`/users/${encodeURIComponent(userId)}`)).json();
}

/** Returns null when nobody is logged in. */
export async function fetchMe(): Promise<Me | null> {
  const res = await fetch("/api/me");
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`GET /me: ${res.status}`);
  return res.json();
}

export async function updateMe(settings: Pick<Me, "displayName" | "profilePublic">): Promise<Me> {
  const res = await request("/me", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(settings),
  });
  return res.json();
}

export async function setVisited(spotId: string, visited: boolean): Promise<void> {
  await request(`/me/visits/${spotId}`, { method: visited ? "PUT" : "DELETE" });
}

export async function logout(): Promise<void> {
  await request("/session", { method: "DELETE" });
}

/** Creates the spot when it has no ID yet. */
export async function saveSpot(id: string | null, spot: Omit<Spot, "id">): Promise<Spot> {
  const res = await request(id ? `/admin/spots/${id}` : "/admin/spots", {
    method: id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(spot),
  });
  return res.json();
}

/** Returns false when the spot cannot be deleted because users visited it. */
export async function deleteSpot(id: string): Promise<boolean> {
  const res = await fetch(`/api/admin/spots/${id}`, { method: "DELETE" });
  if (res.status === 409) return false;
  if (!res.ok) throw new Error(`DELETE /admin/spots/${id}: ${res.status}`);
  return true;
}

export type LibraryLicense = {
  name: string;
  version: string;
  /** SPDX identifier. */
  identifier: string;
  text: string;
};

/** Vite only writes the list on build, so the dev server does not have it. */
export async function fetchLicenses(): Promise<LibraryLicense[]> {
  const res = await fetch("/licenses.json");
  if (!res.ok) throw new Error(`GET /licenses.json: ${res.status}`);
  return res.json();
}
