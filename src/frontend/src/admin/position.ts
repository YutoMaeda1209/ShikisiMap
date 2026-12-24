export type Position = { lat: number; lng: number };

/** 入力途中の値も保持できるよう、文字列で持つ。 */
export type PositionInput = { lat: string; lng: string };

export function formatPosition({ lat, lng }: Position): PositionInput {
  return { lat: String(lat), lng: String(lng) };
}

export function parseCoordinate(text: string, limit: number): number | null {
  const value = Number(text);
  return text.trim() !== "" && Math.abs(value) <= limit ? value : null;
}

export function parsePosition(input: PositionInput): Position | null {
  const lat = parseCoordinate(input.lat, 90);
  const lng = parseCoordinate(input.lng, 180);
  return lat !== null && lng !== null ? { lat, lng } : null;
}

/** Googleマップなどでコピーした「緯度, 経度」を読み取る。 */
export function parsePair(text: string): PositionInput | null {
  const match = text.trim().match(/^\(?(-?[\d.]+)\s*,\s*(-?[\d.]+)\)?$/);
  return match && { lat: match[1], lng: match[2] };
}
