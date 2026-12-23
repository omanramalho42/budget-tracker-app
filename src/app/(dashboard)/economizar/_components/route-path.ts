type Position = [number, number]

/**
 * Parte do trajeto já percorrida, de 0 a 1 do caminho. O último ponto é a
 * posição atual. Em trechos de cidade, a curvatura da Terra não faz diferença.
 */
export function travelled(line: Position[], progress: number): Position[] {
  if (progress >= 1 || line.length < 2) return line
  // um grau de longitude encolhe longe do equador
  const shrink = Math.cos((line[0][1] * Math.PI) / 180)
  const lengths = line
    .slice(1)
    .map(([lng, lat], index) =>
      Math.hypot((lng - line[index][0]) * shrink, lat - line[index][1]),
    )
  let left = lengths.reduce((total, length) => total + length, 0) * progress
  for (let index = 0; index < lengths.length; index++) {
    if (left <= lengths[index]) {
      const [fromLng, fromLat] = line[index]
      const [toLng, toLat] = line[index + 1]
      const part = lengths[index] ? left / lengths[index] : 0
      return [
        ...line.slice(0, index + 1),
        [
          fromLng + (toLng - fromLng) * part,
          fromLat + (toLat - fromLat) * part,
        ],
      ]
    }
    left -= lengths[index]
  }
  return line
}
