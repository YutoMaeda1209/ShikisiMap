export type Place = {
  title: string;
  lat: number;
  lng: number;
};

/** 国土地理院のAPIで住所を検索する。国内の住所だけに対応している。 */
export async function searchAddress(address: string): Promise<Place[]> {
  // 郵便番号が付いていると見つからない。
  const query = address.replace(/^〒?\s*\d{3}[-‐‑‒–—−－]?\d{4}\s*/, "").trim();
  if (!query) return [];
  const res = await fetch(`https://msearch.gsi.go.jp/address-search/AddressSearch?q=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error(`address search: ${res.status}`);
  const features: { geometry: { coordinates: [number, number] }; properties: { title: string } }[] = await res.json();
  return features.slice(0, 5).map(({ geometry, properties }) => ({
    title: properties.title,
    lng: geometry.coordinates[0],
    lat: geometry.coordinates[1],
  }));
}
