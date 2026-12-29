export const activityKinds = ["run", "walk", "cycle", "swim", "strength", "other"] as const;

export function decodeRoute(encoded: string) {
  const points: Array<{ lat: number; lon: number }> = [];
  let i = 0;
  let lat = 0;
  let lon = 0;
  function readDelta() {
    let value = 0;
    for (let shift = 0; shift <= 25 && i < encoded.length; shift += 5) {
      const part = encoded.charCodeAt(i++) - 63;
      if (part < 0 || part > 63) return null;
      value |= (part & 31) << shift;
      if (part < 32) return value & 1 ? ~(value >> 1) : value >> 1;
    }
    return null;
  }
  while (i < encoded.length && points.length < 5000) {
    const nextLat = readDelta();
    const nextLon = readDelta();
    if (nextLat === null || nextLon === null) return [];
    lat += nextLat;
    lon += nextLon;
    if (Math.abs(lat) > 9_000_000 || Math.abs(lon) > 18_000_000) return [];
    points.push({ lat: lat / 100_000, lon: lon / 100_000 });
  }
  return i === encoded.length ? points : [];
}
