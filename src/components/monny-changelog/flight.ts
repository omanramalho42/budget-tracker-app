const { PI, sin, cos, abs, exp, max, min, hypot, atan2 } = Math
const clamp = (value: number, low = 0, high = 1) => min(high, max(low, value))
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Momentos da sequência, em segundos. */
const TURBO = 1.8
const DIZZY = 2.6
const SCARED = 2.88
const CRASH = 3.2
const RETURN = 3.6
const LAND = 4.1
const END = 5

/** Distância da câmera, a mesma do `perspective` do CSS. */
const CAMERA = 1100

/**
 * Rota da nave: instante, posição a partir do centro (em frações da tela),
 * profundidade em px e giros em graus.
 */
const ROUTE = [
  // entra de longe, faz uma curva e passa perto da câmera
  [0, -0.75, -0.3, -900, 10, 50, -18],
  [0.3, -0.3, 0.02, -380, -14, 30, 16],
  [0.6, 0.06, 0.2, 60, -22, -8, 4],
  [0.85, 0.31, 0.04, 220, 10, -32, -40],
  // looping
  [1.03, 0.2, -0.24, 60, 18, -12, -150],
  [1.2, -0.04, -0.22, -120, 12, 16, -245],
  [1.4, -0.08, 0.1, 40, -14, 24, -345],
  [1.6, 0.14, 0.12, 260, -18, -14, -372],
  // toma distância e liga o turbo, de um lado para o outro
  [TURBO, -0.12, 0.02, 40, 0, 12, -352],
  [1.95, -0.31, 0.05, -60, 6, 34, -338],
  [2.2, 0.34, -0.14, 60, -6, 38, -372],
  [2.32, 0.38, -0.02, 0, 0, -10, -350],
  [2.52, -0.33, 0.1, 40, 4, -38, -344],
  // erra a curva, bate na lateral e perde o controle
  [DIZZY, -0.4, 0.1, -20, 0, -10, -372],
  [2.8, -0.14, -0.2, 160, 28, 26, -190],
  [3, 0.12, 0.13, 40, -26, -28, -30],
  [CRASH, 0.72, -0.02, -40, 8, 24, 24],
]

/** Valores da rota em um instante, com passagem suave pelos pontos. */
function routeAt(t: number) {
  const time = clamp(t, 0, CRASH)
  let i = 0
  while (i < ROUTE.length - 2 && time > ROUTE[i + 1][0]) i++
  const slope = (at: number, k: number) => {
    const a = ROUTE[max(0, at - 1)]
    const b = ROUTE[min(ROUTE.length - 1, at + 1)]
    return (b[k] - a[k]) / (b[0] - a[0])
  }
  const from = ROUTE[i]
  const to = ROUTE[i + 1]
  const span = to[0] - from[0]
  const p = (time - from[0]) / span
  const p2 = p * p
  const p3 = p2 * p
  return [1, 2, 3, 4, 5, 6].map(
    (k) =>
      (2 * p3 - 3 * p2 + 1) * from[k] +
      (p3 - 2 * p2 + p) * span * slope(i, k) +
      (3 * p2 - 2 * p3) * to[k] +
      (p3 - p2) * span * slope(i + 1, k),
  )
}

/** Sorteio fixo: o mesmo instante sempre desenha o mesmo quadro. */
const random = (seed: number) => {
  const value = sin(seed * 127.1 + 311.7) * 43758.5453
  return value - Math.floor(value)
}

const SPRITE = 120
const DEBRIS = Array.from({ length: 18 }, (_, i) => ({
  sprite: i % 6,
  // um a cada quatro vem na direção de quem está vendo
  near: i % 4 === 1,
  vx: -mix(0.3, 1.25, random(i)),
  vy: mix(-1.05, 0.25, random(i + 40)),
  y: mix(-0.08, 0.08, random(i + 80)),
  size: mix(0.6, 1.15, random(i + 120)),
  spin: mix(-9, 9, random(i + 160)),
  tumble: mix(4, 11, random(i + 200)),
}))
const SPARKS = Array.from({ length: 44 }, (_, i) => ({
  angle: PI + mix(-1.25, 1.25, random(i + 300)),
  speed: mix(0.5, 1.7, random(i + 350)),
  life: mix(0.3, 0.8, random(i + 400)),
}))
/** Fitas do rastro: distância do meio e largura, em frações da nave. */
const STRANDS = [
  { color: '#a855f7', side: 0, width: 0.1, turbo: 2.5 },
  { color: '#22d3ee', side: -0.14, width: 0.05, turbo: 2 },
  { color: '#ff8a2b', side: 0.14, width: 0.05, turbo: 2 },
  { color: '#ffe9a8', side: 0.02, width: 0.012, turbo: 5 },
]
/** Atraso, em segundos, e opacidade de cada vulto do turbo. */
const GHOSTS = [
  [0.15, 0.1],
  [0.1, 0.18],
  [0.05, 0.28],
]

export type FlightPose = 'voa' | 'tonto' | 'susto'
export type FlightParts = {
  canvas: HTMLCanvasElement
  ship: HTMLElement
  poses: Record<FlightPose, HTMLImageElement>
  /** O Monny de curativo, já parado no lugar final. */
  sign: HTMLElement
  /** Partes da página que tremem com a batida. */
  shaken: () => HTMLElement[]
  /** Imagens usadas só no canvas. */
  art: string
}
export type Flight = { hold: () => void; release: () => void }

const load = async (src: string) => {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

/**
 * Os cinco segundos do Monny. Tudo é função do instante: nada fica acumulado
 * entre quadros, e os elementos são movidos direto, sem passar pelo React.
 */
export async function startFlight(
  parts: FlightParts,
  signal: AbortSignal,
  onEnd: () => void,
): Promise<Flight> {
  const { canvas, ship, poses, sign, art } = parts
  const [explosion, smoke, debris] = await Promise.all([
    load(`${art}/explosao.webp`),
    load(`${art}/fumaca.webp`),
    load(`${art}/destrocos.webp`),
    ...Object.values(poses).map((image) => image.decode()),
    sign.querySelector('img')!.decode(),
  ])
  const pen = canvas.getContext('2d')
  const idle = { hold() {}, release() {} }
  if (signal.aborted) return idle
  if (!pen) throw new Error('canvas indisponível')

  let width = 0
  let height = 0
  let size = 0
  let signSize = 0
  const measure = () => {
    width = canvas.clientWidth
    height = canvas.clientHeight
    size = ship.offsetWidth
    signSize = sign.offsetWidth
    const density = min(devicePixelRatio || 1, 1.5)
    canvas.width = width * density
    canvas.height = height * density
    pen.setTransform(density, 0, 0, density, 0, 0)
  }
  measure()
  addEventListener('resize', measure, { signal })

  /** Onde a nave aparece na tela, já com a perspectiva. */
  const project = (t: number) => {
    const [x, y, z, , , turn] = routeAt(t)
    const scale = CAMERA / (CAMERA - z)
    return {
      x: width / 2 + x * width * scale,
      y: height / 2 + y * height * scale,
      scale,
      turn: (turn * PI) / 180,
    }
  }

  function trails(t: number) {
    const turbo = clamp((t - TURBO) / 0.15)
    // depois da batida, o rastro termina de passar
    const end = min(t, CRASH)
    const length = mix(0.3, 0.42, turbo)
    const steps = 30
    const points = Array.from({ length: steps + 1 }, (_, i) =>
      project(max(0, t - (length * i) / steps)),
    ).filter((_, i) => t - (length * i) / steps <= end)
    if (points.length < 3) return
    const [head] = points
    // some no ponto mais distante: na curva, a ponta da fita volta para perto
    const reach = max(
      1,
      ...points.map(({ x, y }) => hypot(x - head.x, y - head.y)),
    )
    for (const { color, side, width: strand, turbo: grow } of STRANDS) {
      const edges = points.map((point, i) => {
        const next = points[min(i + 1, points.length - 1)]
        const back = points[max(i - 1, 0)]
        const angle = atan2(next.y - back.y, next.x - back.x)
        const wave = 1 + 0.45 * sin(t * 26 - i * 0.32)
        const unit = size * point.scale
        return {
          x: point.x - sin(angle) * side * wave * unit,
          y: point.y + (cos(angle) * side * wave + 0.12) * unit,
          nx: -sin(angle),
          ny: cos(angle),
          // fina nas duas pontas: a da frente fica escondida pela nave
          half:
            (strand *
              mix(1, grow, turbo) *
              unit *
              (1 - i / steps) *
              Math.sqrt(min(1, i / 5))) /
            2,
        }
      })
      const fade = pen!.createRadialGradient(
        head.x,
        head.y,
        0,
        head.x,
        head.y,
        reach,
      )
      fade.addColorStop(0, color)
      fade.addColorStop(1, `${color}00`)
      pen!.fillStyle = fade
      // um halo largo e fraco por baixo da fita faz o brilho de neon
      for (const [spread, alpha] of [
        [2.6, 0.2],
        [1, 0.85],
      ]) {
        pen!.globalAlpha = alpha
        pen!.beginPath()
        for (const { x, y, nx, ny, half } of edges)
          pen!.lineTo(x + nx * half * spread, y + ny * half * spread)
        for (const { x, y, nx, ny, half } of edges.reverse())
          pen!.lineTo(x - nx * half * spread, y - ny * half * spread)
        edges.reverse()
        pen!.fill()
      }
    }
    pen!.globalAlpha = 1
  }

  function flame(t: number) {
    const power = clamp((t - TURBO) / 0.12)
    if (!power || t >= CRASH) return
    const now = project(t)
    const before = project(t - 0.02)
    const unit = size * now.scale
    pen!.save()
    pen!.translate(now.x, now.y + unit * 0.12)
    pen!.rotate(atan2(before.y - now.y, before.x - now.x))
    pen!.scale(1, 0.3)
    for (const [reach, color] of [
      [1.25, '#ff5e1a'],
      [0.95, '#ffd166'],
    ] as const) {
      const far = unit * reach * power * (0.93 + 0.07 * sin(t * 170))
      const fire = pen!.createRadialGradient(0, 0, 0, 0, 0, far)
      fire.addColorStop(0, color)
      fire.addColorStop(0.45, `${color}cc`)
      fire.addColorStop(1, `${color}00`)
      pen!.fillStyle = fire
      pen!.beginPath()
      pen!.arc(0, 0, far, -PI / 2, PI / 2)
      pen!.fill()
    }
    pen!.restore()
    // vultos deixados pela velocidade
    const pose = poses[poseAt(t)]
    for (const [back, alpha] of GHOSTS) {
      const ghost = project(t - back)
      const side = size * ghost.scale
      pen!.save()
      pen!.globalAlpha = alpha * power
      pen!.translate(ghost.x, ghost.y)
      pen!.rotate(ghost.turn)
      pen!.drawImage(pose, -side / 2, -side / 2, side, side)
      pen!.restore()
    }
  }

  function sparks(age: number, x: number, y: number, flip: number) {
    if (age < 0) return
    pen!.lineCap = 'round'
    pen!.strokeStyle = '#ffb347'
    const reach = min(width, height) * 0.65
    for (const { angle, speed, life } of SPARKS) {
      if (age > life) continue
      const at = (time: number) => {
        const far = (speed * reach * (1 - exp(-time * 3.2))) / 1.6
        return [
          x + flip * cos(angle) * far,
          y + sin(angle) * far + 0.7 * reach * time * time,
        ] as const
      }
      const left = 1 - age / life
      pen!.globalAlpha = left
      pen!.lineWidth = 1 + 3 * left
      pen!.beginPath()
      pen!.moveTo(...at(max(0, age - 0.05)))
      pen!.lineTo(...at(age))
      pen!.stroke()
    }
    pen!.globalAlpha = 1
  }

  function blast(age: number) {
    if (age < 0) return
    const y = height * (0.5 + ROUTE[ROUTE.length - 1][2])
    const tall = min(height * 0.68, width, 640)
    // as duas artes foram cortadas na lateral: ficam coladas na borda direita
    const stick = (image: HTMLImageElement, scale: number, alpha: number) => {
      if (alpha <= 0) return
      const h = tall * scale
      const w = (h * image.naturalWidth) / image.naturalHeight
      pen!.globalAlpha = alpha
      pen!.drawImage(image, width - w, y - h / 2, w, h)
    }
    stick(
      smoke,
      0.75 + 0.6 * (1 - exp(-age * 2)),
      0.95 * clamp((age - 0.12) / 0.2) * clamp((1.7 - age) / 0.9),
    )
    stick(
      explosion,
      0.3 + 0.78 * (1 - exp(-age * 11)),
      clamp((0.72 - age) / 0.34),
    )
    const flash = clamp(1 - age / 0.16)
    if (flash) {
      const glow = pen!.createRadialGradient(width, y, 0, width, y, tall * 0.8)
      glow.addColorStop(0, '#fff6d8')
      glow.addColorStop(0.35, '#ffb347cc')
      glow.addColorStop(1, '#ff8a2b00')
      pen!.globalAlpha = flash * 0.9
      pen!.fillStyle = glow
      pen!.fillRect(0, 0, width, height)
    }
    pen!.globalAlpha = 1
    sparks(age, width, y, 1)
    const unit = clamp(size * 0.24, 30, 56)
    // na tela estreita eles voam menos para os lados, mas não menos para cima
    const across = max(width * 0.62, 340)
    for (const piece of DEBRIS) {
      const drag = (1 - exp(-age * 2.2)) / 1.5
      const side = unit * piece.size * (piece.near ? 1 + age * 1.8 : 1)
      pen!.save()
      pen!.globalAlpha = clamp((1.5 - age) / 0.35)
      pen!.translate(
        width + piece.vx * across * drag * 1.5,
        y + height * (piece.y + piece.vy * drag + 0.62 * age * age),
      )
      pen!.rotate(piece.spin * age)
      pen!.scale(1, mix(0.35, 1, abs(cos(piece.tumble * age))))
      pen!.drawImage(
        debris,
        piece.sprite * SPRITE,
        0,
        SPRITE,
        SPRITE,
        -side / 2,
        -side / 2,
        side,
        side,
      )
      pen!.restore()
    }
    pen!.globalAlpha = 1
  }

  let shaken: HTMLElement[] | null = null
  const settle = () => {
    for (const element of shaken ?? []) element.style.translate = ''
  }
  function shake(age: number) {
    if (age < 0) return
    shaken ??= parts.shaken().filter((element) => {
      const box = element.getBoundingClientRect()
      return box.bottom > 0 && box.top < innerHeight
    })
    const force = 9 * clamp(1 - age / 0.5) ** 2
    if (!force) return settle()
    const x = force * sin(age * 78)
    const y = force * 0.7 * sin(age * 61 + 1)
    for (const element of shaken)
      element.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`
  }

  function comeBack(t: number) {
    const shown = t >= RETURN
    sign.style.visibility = shown ? 'visible' : 'hidden'
    if (!shown) return
    // volta rolando pela borda onde bateu e cai em pé
    const p = clamp((t - RETURN) / (LAND - RETURN))
    const after = max(0, t - LAND)
    const squash = p < 1 ? 0 : 0.2 * exp(-6 * after) * cos(17 * after)
    const sway = p < 1 ? 0 : 5 * exp(-3.4 * after) * sin(13 * after)
    const x = (1 - p) * signSize * 1.5
    const y = -signSize * (0.55 * 4 * p * (1 - p) + 0.25 * (1 - p))
    const spin = 300 * (1 - p) ** 1.3
    sign.style.transform = `perspective(${CAMERA}px) translate3d(${x}px,${y}px,0) rotateY(${-40 * (1 - p)}deg) translateY(${-signSize * 0.45 * (1 - p)}px) rotate(${spin + sway}deg) translateY(${signSize * 0.45 * (1 - p)}px) scale(${1 + squash * 0.7},${1 - squash})`
  }

  function poseAt(t: number): FlightPose {
    return t < DIZZY ? 'voa' : t < SCARED ? 'tonto' : 'susto'
  }

  function draw(t: number) {
    pen!.clearRect(0, 0, width, height)
    const flying = t < CRASH
    ship.style.visibility = flying ? 'visible' : 'hidden'
    trails(t)
    if (flying) {
      flame(t)
      const [x, y, z, rx, ry, rz] = routeAt(t)
      const rattle = t > TURBO ? sin(t * 140) * 0.006 * size : 0
      ship.style.transform = `translate3d(${x * width}px,${y * height + rattle}px,${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`
      const current = poseAt(t)
      for (const [name, image] of Object.entries(poses))
        image.style.opacity = name === current ? '1' : '0'
    }
    const bump = project(DIZZY)
    sparks((t - DIZZY) * 1.4, max(0, bump.x - size * 0.42), bump.y, -1)
    blast(t - CRASH)
    shake(t - CRASH)
    comeBack(t)
  }

  let clock = 0
  let last = 0
  let held = false
  let frame = 0
  const run = (time: number) => {
    // com a aba escondida não há quadros: a sequência continua de onde parou
    if (last && !held) clock += min(0.1, (time - last) / 1000)
    last = time
    if (clock >= END) {
      pen.clearRect(0, 0, width, height)
      sign.style.transform = ''
      sign.style.visibility = 'visible'
      return onEnd()
    }
    draw(clock)
    frame = requestAnimationFrame(run)
  }
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame)
    settle()
  })
  frame = requestAnimationFrame(run)

  return {
    hold() {
      held = true
    },
    release() {
      held = false
    },
  }
}
