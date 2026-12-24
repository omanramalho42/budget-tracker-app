export type HeroPose = 'empe' | 'deitado'

type Eye = {
  /** Centro do olho, em fração da imagem. */
  x: number
  y: number
  /** Tamanhos, em fração da largura. */
  w: number
  h: number
  turn: number
  irisW: number
  irisH: number
}

/** Medidas dos olhos recortados em `public/monny/topo`. */
export const EYES: Record<
  HeroPose,
  { ratio: number; base: number; eyes: [Eye, Eye] }
> = {
  empe: {
    ratio: 1.10599,
    base: 0.985,
    eyes: [
      {
        x: 0.40144,
        y: 0.33004,
        w: 0.11997,
        h: 0.13197,
        turn: 10.6,
        irisW: 0.07604,
        irisH: 0.08583,
      },
      {
        x: 0.55612,
        y: 0.35153,
        w: 0.11624,
        h: 0.12947,
        turn: 6.1,
        irisW: 0.07604,
        irisH: 0.08583,
      },
    ],
  },
  deitado: {
    ratio: 1.3415,
    base: 0.965,
    eyes: [
      {
        x: 0.41202,
        y: 0.37877,
        w: 0.11304,
        h: 0.12684,
        turn: 18.7,
        irisW: 0.0744,
        irisH: 0.08272,
      },
      {
        x: 0.5607,
        y: 0.40989,
        w: 0.11478,
        h: 0.12461,
        turn: 18.1,
        irisW: 0.07388,
        irisH: 0.08324,
      },
    ],
  },
}

type HeroParts = Record<
  | 'track'
  | 'stage'
  | 'text'
  | 'orb'
  | 'ball'
  | 'ground'
  | 'shadow'
  | 'monny'
  | 'slot'
  | 'stars',
  HTMLElement
>
export type HeroScene = { hop: () => void }

const { PI, sin, cos, abs, exp, max, min } = Math
const clamp = (value: number, low = 0, high = 1) => min(high, max(low, value))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (t: number) => t * t * (3 - 2 * t)
/** Segundos do pulo entre a esfera e o chão. */
const JUMP = 1.05

/**
 * O Monny segue o mouse com os olhos. Ao rolar, pula da esfera, deita no chão e
 * encara quem está vendo; ao subir, volta. Os elementos são movidos direto, sem
 * passar pelo React.
 */
export function startHero(
  parts: HeroParts,
  names: { on: string; ready: string },
  signal: AbortSignal,
): HeroScene {
  const { track, stage, text, orb, ball, ground, shadow, monny, slot, stars } =
    parts
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches

  // As duas poses usam o ponto entre os olhos como origem: o rosto fica no
  // mesmo lugar quando uma troca com a outra no meio do pulo.
  const poseOf = (name: HeroPose) => {
    const { ratio, base, eyes } = EYES[name]
    const [a, b] = eyes
    const element = monny.querySelector<HTMLElement>(`[data-pose=${name}]`)!
    return {
      ratio,
      base,
      eyes,
      element,
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      gap: Math.hypot(b.x - a.x, (b.y - a.y) / ratio),
      width: 0,
      /** Do rosto até o chão. */
      feet: 0,
      parts: Array.from(element.querySelectorAll('[data-eye]')).map((eye) => ({
        iris: eye.querySelector<HTMLElement>('[data-iris]')!,
        shines: Array.from(eye.querySelectorAll<HTMLElement>('[data-shine]')),
        lid: eye.querySelector<HTMLElement>('[data-lid]')!,
      })),
    }
  }
  const standing = poseOf('empe')
  const lying = poseOf('deitado')
  const objects = Array.from(
    orb.querySelectorAll<HTMLElement>('[data-depth]'),
  ).map((element) => ({ element, depth: Number(element.dataset.depth) }))

  function measure() {
    const width = stage.clientWidth
    const view = innerHeight
    track.style.height = stage.style.top = ''
    const height = stage.offsetHeight
    stage.style.top = `${min(0, view - height)}px`
    const run = still ? 0 : Math.round(view * 0.95)
    track.style.height = `${height + run}px`
    let left = 0
    let top = 0
    for (
      let at: HTMLElement | null = slot;
      at && at !== stage;
      at = at.offsetParent as HTMLElement | null
    ) {
      left += at.offsetLeft
      top += at.offsetTop
    }
    const wide = width > 860
    const orbSize = min(
      slot.clientWidth * (wide ? 0.9 : 0.8),
      slot.clientHeight * 0.94,
      560,
    )
    const orbX = left + slot.clientWidth / 2
    const orbY = top + slot.clientHeight / 2
    const standingW = orbSize * 0.98
    const lyingW = min(width * 0.94, 1000, view * 0.68 * lying.ratio)
    const unit = lyingW * lying.gap
    for (const pose of [standing, lying]) {
      const w = unit / pose.gap
      const h = w / pose.ratio
      pose.width = w
      pose.feet = (pose.base - pose.y) * h
      Object.assign(pose.element.style, {
        width: `${w}px`,
        height: `${h}px`,
        left: `${-pose.x * w}px`,
        top: `${-pose.y * h}px`,
        fontSize: `${w * 0.12}px`,
      })
    }
    const floor = height - max(24, view * 0.07)
    orb.style.width = orb.style.height = `${orbSize}px`
    ground.style.height = `${height * 0.6}px`
    return {
      width,
      height,
      view,
      run,
      wide,
      orbSize,
      orbX,
      orbY,
      floor,
      lyingW,
      scale: (standingW * standing.gap) / unit,
      x0: orbX - standingW * (0.5 - standing.x),
      y0:
        orbY +
        (standingW / standing.ratio) * (standing.y - 0.5) -
        orbSize * 0.01,
      x1: width * (wide ? 0.45 : 0.5) + lyingW * (lying.x - 0.5),
      y1: floor - lying.feet,
    }
  }
  let size = measure()

  let mouse: { x: number; y: number } | null = null
  let letGo = 0
  const follow = (event: PointerEvent) => {
    mouse = { x: event.clientX, y: event.clientY }
    letGo = 0
  }
  const listen = { passive: true, signal }
  addEventListener('pointermove', follow, listen)
  addEventListener('pointerdown', follow, listen)
  // sem dedo na tela, ou com o mouse fora da página, volta a olhar para a frente
  for (const name of ['pointerup', 'pointercancel'] as const)
    addEventListener(
      name,
      (event) => {
        if (event.pointerType !== 'mouse') letGo = 1.6
      },
      listen,
    )
  document.documentElement.addEventListener(
    'pointerleave',
    () => {
      mouse = null
    },
    { signal },
  )

  const now = {
    /** Rolagem suavizada, de 0 a 1. */
    scroll: 0,
    /** Pulo, de 0 (na esfera) a 1 (deitado). */
    jump: 0,
    out: false,
    lookX: 0,
    lookY: 0,
    speedX: 0,
    speedY: 0,
    spring: 0,
    springSpeed: 0,
    nextBlink: 2.4,
    blink: 0,
    blinkTotal: 0.2,
    blinkLength: 0.2,
    halfLid: 0,
    onFloor: 0,
    hop: 1,
  }

  function update(dt: number) {
    const scrolled =
      -track.getBoundingClientRect().top - max(0, size.height - size.view)
    const goal = size.run ? clamp(scrolled / size.run) : 0
    now.scroll += (goal - now.scroll) * (1 - exp(-dt * 9))
    // dois limites, para ele não ficar indo e voltando no mesmo ponto
    if (!now.out && goal > 0.2) now.out = true
    else if (now.out && goal < 0.12) now.out = false
    const before = now.jump
    now.jump = clamp(now.jump + (now.out ? dt : -dt) / JUMP)
    const { jump, scroll } = now
    if ((before < 1 && jump === 1) || (before > 0 && jump === 0)) {
      now.springSpeed = -1.5
      if (jump) {
        now.nextBlink = 1.1
        now.blinkLength = 0.42
      }
    }
    now.onFloor = jump === 1 ? now.onFloor + dt : 0
    now.springSpeed += (-190 * now.spring - 13 * now.springSpeed) * dt
    now.spring += now.springSpeed * dt
    if (now.hop < 1) {
      now.hop = min(1, now.hop + dt / 0.55)
      if (now.hop === 1) now.springSpeed = -1.8
    }

    // agacha, voa, amassa ao cair; ao contrário, serve para a volta
    const crouch = sin(PI * clamp(jump / 0.18))
    const p = clamp((jump - 0.14) / 0.74)
    const land = sin(PI * clamp((jump - 0.86) / 0.14))
    const flight = sin(PI * p)
    const change = max(ease(scroll), ease(jump))
    const driftX = size.wide ? -size.width * 0.03 * change : 0
    const driftY = -size.view * (0.04 * scroll + 0.07 * change)
    const orbScale = 1 + (size.wide ? 0.1 : 0.16) * change

    const scale = mix(size.scale, 1, ease(p))
    const x = mix(size.x0 + driftX, size.x1, ease(p))
    const y =
      mix(size.y0 + driftY, size.y1, p) -
      size.view * 0.17 * 4 * p * (1 - p) * (1 - 0.35 * p) -
      sin(PI * now.hop) * size.orbSize * 0.13 * (1 - jump)
    const feet = mix(standing.feet, lying.feet, ease(p)) * scale
    const breath = now.onFloor
      ? sin(now.onFloor * 1.9) * 0.007 * clamp(now.onFloor / 2)
      : 0
    const sy =
      1 - 0.15 * crouch - 0.17 * land + 0.07 * flight + now.spring + breath
    const sx = 1 + (1 - sy) * 0.6
    monny.style.transform = `translate(${x}px,${y}px) rotate(${-13 * flight * cos(p * 2)}deg) translateY(${feet}px) scale(${sx},${sy}) translateY(${-feet}px) scale(${scale})`
    lying.element.classList.toggle(names.on, jump > 0.5)
    standing.element.classList.toggle(names.on, jump <= 0.5)

    // cenário, cada camada em uma velocidade
    orb.style.transform = `translate(${size.orbX - size.orbSize / 2 + driftX}px,${size.orbY - size.orbSize / 2 + driftY}px) scale(${orbScale})`
    const squash = now.spring * 0.3 * (1 - jump)
    ball.style.transform = `scale(${1 + squash},${1 - squash})`
    for (const { element, depth } of objects)
      element.style.transform = `translate(${-now.lookX * depth * 5}px,${-size.view * 0.2 * depth * change - now.lookY * depth * 4}px) rotate(${(depth - 1.1) * 26 * change}deg)`
    stars.style.transform = `translateY(${-size.view * 0.12 * scroll}px)`
    text.style.transform = `translateY(${-size.view * 0.34 * change}px)`
    text.style.opacity = String(clamp(1 - max(scroll * 1.7, jump * 1.9)))
    text.style.visibility = jump > 0.6 ? 'hidden' : ''
    ground.style.transform = `translateY(${mix(size.height + 10, size.floor - size.view * 0.17, change)}px)`
    const lift = clamp((size.floor - (y + feet)) / (size.view * 0.6))
    const shade = size.lyingW / 100
    shadow.style.transform = `translate(${x + size.lyingW * 0.05}px,${size.floor - 4}px) scale(${shade * (0.96 - 0.45 * lift)},${shade * 0.13 * (1 - 0.5 * lift)})`
    shadow.style.opacity = String(clamp((jump - 0.35) * 2) * (1 - 0.6 * lift))

    // olhar: segue o mouse devagar; no pulo mira o destino; no chão encara
    if (letGo && (letGo -= dt) <= 0) {
      letGo = 0
      mouse = null
    }
    const jumping = jump > 0.02 && jump < 0.9
    let aimX = 0
    let aimY = 0
    if (jumping) {
      aimX = now.out ? -0.5 : 0.5
      aimY = now.out ? 0.8 : -0.8
    } else if (jump < 0.5 && mouse && !still) {
      const box = stage.getBoundingClientRect()
      const dx = mouse.x - box.left - x
      const dy = mouse.y - box.top - y
      const distance = Math.hypot(dx, dy) || 1
      const reach = Math.tanh(distance / (size.orbSize * 0.55)) / distance
      aimX = dx * reach
      aimY = dy * reach
    }
    const w = jumping ? 13 : 4.6
    now.speedX += (w * w * (aimX - now.lookX) - 2 * w * now.speedX) * dt
    now.lookX += now.speedX * dt
    now.speedY += (w * w * (aimY - now.lookY) - 2 * w * now.speedY) * dt
    now.lookY += now.speedY * dt
    if (!still && (now.nextBlink -= dt) <= 0) {
      now.blink = now.blinkTotal = now.blinkLength
      now.blinkLength = 0.2
      now.nextBlink = 2.6 + Math.random() * 3.4
    }
    now.blink = max(0, now.blink - dt)
    now.halfLid += ((jump === 1 ? 0.13 : 0) - now.halfLid) * (1 - exp(-dt * 6))
    const lid = max(
      now.halfLid,
      now.blink ? sin((PI * now.blink) / now.blinkTotal) ** 0.6 : 0,
    )
    const { lookX, lookY } = now
    for (const pose of [standing, lying])
      pose.parts.forEach((part, i) => {
        const eye = pose.eyes[i]
        // os olhos convergem um pouco: é o que faz parecer que olha para você
        const inward = (i ? -0.2 : 0.2) * (1 - abs(lookX))
        const px =
          ((clamp(lookX + inward, -1, 1) *
            mix(1, 1.28, abs(lookX)) *
            (eye.w - eye.irisW)) /
            2) *
          pose.width
        const py =
          ((clamp(lookY * 0.95 + 0.1 * (1 - abs(lookY)), -1, 1) *
            mix(1, 1.15, abs(lookY)) *
            (eye.h - eye.irisH)) /
            2) *
          pose.width
        part.iris.style.transform = `translate(${px}px,${py}px) scale(${1 - 0.07 * abs(lookX)},${1 - 0.05 * abs(lookY)})`
        // o reflexo é da luz, não do olho: anda menos que a íris
        const iris = eye.irisW * pose.width
        part.shines[0].style.transform = `translate(${px * 0.72 + iris * 0.24}px,${py * 0.72 - iris * 0.27}px)`
        part.shines[1].style.transform = `translate(${px * 0.8 - iris * 0.2}px,${py * 0.8 + iris * 0.24}px)`
        part.lid.style.transform = `translateY(${mix(-104, -4, lid)}%)`
      })
  }

  const place = () => {
    if (signal.aborted) return
    size = measure()
    update(0)
  }
  place()
  stage.classList.add(names.ready)
  // a largura muda o arranjo; a altura da janela também conta
  const resize = new ResizeObserver(place)
  resize.observe(stage)
  addEventListener('resize', place, { signal })
  document.fonts?.ready.then(place)

  let frame = 0
  let last = 0
  const run = (time: number) => {
    frame = requestAnimationFrame(run)
    let dt = min(0.1, (time - last) / 1000)
    last = time
    // passos curtos: as molas não estouram se a aba engasgar
    for (; dt > 0; dt -= 1 / 60) update(min(dt, 1 / 60))
  }
  const watcher = new IntersectionObserver((entries) => {
    cancelAnimationFrame(frame)
    if (still || !entries[entries.length - 1].isIntersecting) return
    last = performance.now()
    frame = requestAnimationFrame(run)
  })
  watcher.observe(stage)
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame)
    resize.disconnect()
    watcher.disconnect()
  })

  return {
    hop() {
      if (!still && !now.jump) now.hop = 0
    },
  }
}
