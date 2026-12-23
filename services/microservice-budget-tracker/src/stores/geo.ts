export type Point = { lat: number; lng: number }

// ruas não são linhas retas: aproxima o trajeto a partir da distância direta
const ROAD_FACTOR = 1.3
const EARTH_KM = 6371
const radians = (degrees: number) => (degrees * Math.PI) / 180

/** Distância estimada de carro, em km. */
export function roadKm(a: Point, b: Point) {
  const lat = radians(b.lat - a.lat)
  const lng = radians(b.lng - a.lng)
  const h =
    Math.sin(lat / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(lng / 2) ** 2
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h)) * ROAD_FACTOR
}
