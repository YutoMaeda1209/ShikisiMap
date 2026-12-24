import type { Spot } from "../api";

export type RegionProgress = { name: string; visitedCount: number; spots: Spot[] };

const prefectures = [
  "北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県", "茨城県",
  "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県", "新潟県", "富山県",
  "石川県", "福井県", "山梨県", "長野県", "岐阜県", "静岡県", "愛知県", "三重県",
  "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県", "鳥取県", "島根県",
  "岡山県", "広島県", "山口県", "徳島県", "香川県", "愛媛県", "高知県", "福岡県",
  "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県",
];

function getRegion(address: string): string {
  return prefectures.find((prefecture) => address.includes(prefecture)) ?? "海外";
}

/** 都道府県などの地域ごとに集計し、訪問済みの割合が高い順に並べる。 */
export function groupByRegion(spots: Spot[], visitedSpotIds: Set<string>): RegionProgress[] {
  const regions = new Map<string, RegionProgress>();
  for (const spot of spots) {
    const name = getRegion(spot.address);
    const region = regions.get(name) ?? { name, visitedCount: 0, spots: [] };
    region.spots.push(spot);
    if (visitedSpotIds.has(spot.id)) region.visitedCount++;
    regions.set(name, region);
  }
  return [...regions.values()].sort(
    (a, b) => b.visitedCount / b.spots.length - a.visitedCount / a.spots.length || b.spots.length - a.spots.length
  );
}
