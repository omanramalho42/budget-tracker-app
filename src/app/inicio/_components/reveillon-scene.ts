// Réveillon na praia em pixels: céu com fogos, prédios, mar, jangada e areia.
// Desenhado em um canvas pequeno, que o CSS amplia sem suavizar.

type Ctx = CanvasRenderingContext2D

const COLORS: Record<string, string> = {
  w: '#fff6e9',
  g: '#d9c8ff',
  s: '#c98a5e',
  h: '#3b1a2e',
  p: '#8b5cf6',
  d: '#5a2be2',
  o: '#ff8a2b',
  k: '#1a0b47',
  t: '#8a4b2f',
  l: '#2f9e62',
  m: '#1f6b4a',
  y: '#ffd84d',
  r: '#ff5c8a',
  b: '#5ad1ff',
}

const PALM = [
  '....lll....lll....',
  '..lllllll.lllmll..',
  '.lll..llllll..lll.',
  'll...lllmllll...ll',
  'l..lll.lttl.lll..l',
  '..ll...ltt...ll...',
  '.ll.....tt....ll..',
  '.l......tt.....l..',
  '........tt........',
  '.......tt.........',
  '.......tt.........',
  '.......tt.........',
  '.......tt.........',
  '......tt..........',
  '......tt..........',
  '......tt..........',
  '......ttt.........',
]
const JANGADA = [
  '......w.....',
  '......ww....',
  '......www...',
  '.....gwwww..',
  '.....gwwwww.',
  '....ggwwwww.',
  '....ggwwwwww',
  '...gggwwwwww',
  '......t.....',
  'tttttttttttt',
  '.tttttttttt.',
]
/** De branco, como manda a tradição. */
const CHEERING = [
  's.hh.s',
  's.ss.s',
  '.wwww.',
  '..ww..',
  '..ww..',
  '..ww..',
  '..ss..',
]
const STANDING = ['.hh.', '.ss.', 'wwww', 'swws', '.ww.', '.ww.', '.ss.']
const MONNY = [
  'o........o',
  'oo.pppp.oo',
  '.pppppppp.',
  'ppwwppwwpp',
  'ppwkppkwpp',
  'pppppppppp',
  'ppkwwwwkpp',
  'pppkkkkppp',
  '.pppppppp.',
  '.dpppppd..',
  '..dd..dd..',
]
const BOTTLE = ['.y.', '.y.', '.m.', 'mmm', 'mwm', 'mwm', 'mmm']

const SKY = [
  '#0d0428',
  '#16073a',
  '#210b50',
  '#341066',
  '#541a78',
  '#7d2a7c',
  '#b0486c',
  '#e2764e',
]
const FIREWORKS = [
  '#ffd84d',
  '#ff5c8a',
  '#5ad1ff',
  '#a78bfa',
  '#ff8a2b',
  '#7ef0b0',
]
const LIGHTS = ['#ffd84d', '#ff5c8a', '#5ad1ff', '#7ef0b0']
// limiares do pontilhado entre duas cores do céu
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

/** Número entre 0 e 1, sempre o mesmo para a mesma entrada. */
const noise = (seed: number) => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return value - Math.floor(value)
}

function dot(ctx: Ctx, color: string, x: number, y: number, w = 1, h = 1) {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), w, h)
}

/** Desenha com os pés na linha `ground`. */
function sprite(ctx: Ctx, rows: string[], x: number, ground: number) {
  rows.forEach((row, y) => {
    for (let i = 0; i < row.length; i++)
      if (row[i] !== '.')
        dot(ctx, COLORS[row[i]], x + i, ground - rows.length + y)
  })
}

export type Scene = {
  cols: number
  rows: number
  /** Coluna onde o desenho começa: antes dela fica o texto. */
  from: number
  /** Coluna onde o letreiro começa, na tela larga. */
  board: number | null
}

const SAND = 5
const SEA = 7

/** O que não se mexe; é desenhado uma vez por tamanho de tela. */
export function drawBackdrop(ctx: Ctx, { cols, rows, from }: Scene) {
  const horizon = rows - SAND - SEA
  for (let y = 0; y < horizon; y++) {
    const level = (y / horizon) ** 1.35 * (SKY.length - 1)
    const base = Math.floor(level)
    for (let x = 0; x < cols; x++) {
      const next = (level - base) * 16 > DITHER[(y % 4) * 4 + (x % 4)]
      dot(ctx, SKY[Math.min(SKY.length - 1, base + Number(next))], x, y)
    }
  }
  // prédios da orla, com algumas janelas acesas
  for (let x = from, i = 0; x < cols; i++) {
    const width = 5 + Math.floor(noise(i) * 6)
    const height = 4 + Math.floor(noise(i + 50) * 9)
    dot(ctx, '#1c0a45', x, horizon - height, width, height)
    for (let wx = x + 1; wx < x + width - 1; wx += 2)
      for (let wy = horizon - height + 1; wy < horizon - 1; wy += 2)
        if (noise(wx * 7 + wy * 13) > 0.55) dot(ctx, '#ffc66b', wx, wy)
    x += width + (noise(i + 90) > 0.7 ? 2 : 0)
  }
  dot(ctx, '#2a1263', 0, horizon, cols, SEA)
  dot(ctx, '#f3d3a2', 0, rows - SAND, cols, SAND)
  for (let x = 0; x < cols; x++) {
    if (x % 2) dot(ctx, '#d9a978', x, rows - SAND + 1)
    if (noise(x + 400) > 0.7) dot(ctx, '#d9a978', x, rows - 1 - (x % 3))
  }
}

/** Um rojão: sobe, abre em círculo e cai apagando. */
function firework(ctx: Ctx, scene: Scene, index: number, time: number) {
  const period = 3.4 + noise(index) * 1.8
  const clock = time + noise(index + 9) * period
  const turn = Math.floor(clock / period)
  const age = clock % period
  const seed = index * 31 + turn * 17
  const horizon = scene.rows - SAND - SEA
  // na tela larga, à esquerda do letreiro; na estreita, abaixo dele
  const right = scene.board ?? scene.cols
  const span = right - scene.from
  const x = scene.from + (0.08 + noise(seed) * 0.84) * span
  const y =
    scene.board === null
      ? horizon - 26 + noise(seed + 1) * 9
      : horizon * (0.2 + noise(seed + 1) * 0.36)
  const color = FIREWORKS[Math.floor(noise(seed + 2) * FIREWORKS.length)]
  const rise = 0.7
  if (age < rise) {
    const at = horizon - (horizon - y) * (1 - (1 - age / rise) ** 2)
    dot(ctx, '#fff6e9', x, at, 1, 2)
    return
  }
  const burst = (age - rise) / 1.7
  if (burst > 1) return
  const reach = 5 + noise(seed + 3) * (scene.board === null ? 3 : 5)
  const spread = 1 - (1 - burst) ** 3
  for (const [ring, count] of [
    [1, 16],
    [0.55, 9],
  ])
    for (let i = 0; i < count; i++) {
      // some aos poucos, um ponto de cada vez
      if (burst > 0.55 && noise(seed + i + ring * 100) < (burst - 0.55) * 2.2)
        continue
      const angle = (i / count) * Math.PI * 2 + ring
      dot(
        ctx,
        burst < 0.15 ? '#ffffff' : ring === 1 ? color : '#fff6e9',
        x + Math.cos(angle) * reach * ring * spread,
        y + Math.sin(angle) * reach * ring * spread + burst * burst * 4,
      )
    }
}

/** Tudo o que se mexe, por cima do fundo. `time` em segundos. */
export function drawLife(ctx: Ctx, scene: Scene, time: number) {
  const { cols, rows, from, board } = scene
  const horizon = rows - SAND - SEA
  const ground = rows - SAND + 2
  for (let i = 0; i < cols / 3; i++) {
    const twinkle = Math.sin(time * (0.8 + noise(i) * 1.6) + i)
    const x = noise(i + 20) * cols
    const y = noise(i + 70) * horizon
    // nada atrás do texto
    const clear = board === null ? y > horizon - 32 : x > from
    if (clear && twinkle > -0.4)
      dot(ctx, twinkle > 0.6 ? '#ffffff' : '#8f7bd0', x, y * 0.9)
  }
  const shows = Math.max(4, Math.round(((board ?? cols) - from) / 14))
  for (let i = 0; i < shows; i++) firework(ctx, scene, i, time)
  // reflexo dos fogos na água
  for (let y = horizon + 1; y < rows - SAND; y++)
    for (let i = 0; i < cols / 9; i++) {
      const seed = i * 3 + y * 101
      const x = (noise(seed) * cols + time * (1 + noise(seed + 1) * 2)) % cols
      dot(
        ctx,
        noise(seed + 2) > 0.8 ? '#ff9f6b' : '#6d43c9',
        x,
        y,
        1 + Math.round(noise(seed + 3) * 2),
      )
    }
  // a espuma vai e volta
  for (let x = 0; x < cols; x++)
    dot(
      ctx,
      '#d9c8ff',
      x,
      rows - SAND - 1 + Math.round(Math.sin(x / 9 + time * 0.9) * 0.6),
    )

  // na tela larga a turma fica antes do letreiro; na estreita, na praia toda
  const end = board ?? cols
  const width = end - from
  const at = (share: number) => Math.round(from + width * share)
  const palm = at(board === null ? 0.36 : 0.12)
  // o grupo termina antes do pé do letreiro
  const group = Math.min(at(0.62), end - 33)
  sprite(
    ctx,
    JANGADA,
    (board === null ? at(0.08) : from - 18) + Math.sin(time * 0.35) * 3,
    horizon + 4 + Math.round(Math.sin(time * 1.4) * 0.6),
  )
  sprite(ctx, PALM, palm, ground)
  const hop = (offset: number) =>
    Math.max(0, Math.round(Math.sin(time * 5 + offset) * 1.2))
  sprite(ctx, CHEERING, group, ground + 1 - hop(0))
  sprite(ctx, STANDING, group + 8, ground + 1)
  sprite(ctx, MONNY, group + 15, ground + 2 - hop(2))
  sprite(ctx, BOTTLE, group + 27, ground + 1)
  if (board !== null) {
    sprite(ctx, PALM, cols - 19, ground)
    sprite(ctx, CHEERING, board + 16, ground + 1 - hop(4))
    sprite(ctx, STANDING, board + 24, ground + 1)
  }
  // cordão de luzes entre a palmeira e o letreiro
  const start = palm + 9
  const top = ground - PALM.length + 3
  for (let x = start, i = 0; x < end; x += 3, i++) {
    const share = (x - start) / (end - start)
    dot(
      ctx,
      LIGHTS[(i + Math.floor(time * 2)) % LIGHTS.length],
      x,
      top + Math.sin(share * Math.PI) * 4,
    )
  }
}
