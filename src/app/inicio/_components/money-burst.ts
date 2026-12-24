import { isMuted, whenMuted } from './sounds'

const FILES = '/monny/dinheiro'

/** Tempos em milissegundos, contados do clique. */
const T = { tinta: 620, forma: 480, formaDur: 420, explode: 1350, abre: 1900 }
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const prog = (t: number, from: number, dur: number) => clamp((t - from) / dur)
const smooth = (p: number) => p * p * (3 - 2 * p)
const back = (p: number) => 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2
const rand = (a: number, b: number) => a + Math.random() * (b - a)
const load = (src: string) =>
  new Promise<HTMLImageElement | null>((ok) => {
    const img = new Image()
    img.onload = () => ok(img)
    img.onerror = () => ok(null)
    img.src = src
  })

/* ---------- a nota ---------- */
const W = 640
const H = 272
function drawBill(face: HTMLImageElement | null, front: boolean) {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  const ink = '#0f5a37'
  const paper = g.createLinearGradient(0, 0, W, H)
  paper.addColorStop(0, '#b9efc0')
  paper.addColorStop(0.5, '#8fdf9f')
  paper.addColorStop(1, '#6fce89')
  g.fillStyle = paper
  g.fillRect(0, 0, W, H)
  // guilhochê: ondas finas que se cruzam
  g.save()
  g.beginPath()
  g.rect(22, 22, W - 44, H - 44)
  g.clip()
  g.strokeStyle = ink
  g.globalAlpha = 0.24
  g.lineWidth = 1.3
  for (let k = 0; k < 26; k++) {
    g.beginPath()
    for (let x = 0; x <= W; x += 8) {
      const y = H / 2 + Math.sin(x / 52 + k * 0.24) * (118 - k * 9)
      if (x) g.lineTo(x, y)
      else g.moveTo(x, y)
    }
    g.stroke()
  }
  g.restore()
  g.strokeStyle = ink
  g.lineWidth = 9
  g.strokeRect(17, 17, W - 34, H - 34)
  g.lineWidth = 2.5
  g.strokeRect(30, 30, W - 60, H - 60)
  // cantos
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  for (const [x, y] of [
    [72, 70],
    [W - 72, 70],
    [72, H - 70],
    [W - 72, H - 70],
  ]) {
    g.fillStyle = ink
    g.beginPath()
    g.arc(x, y, 35, 0, 7)
    g.fill()
    g.fillStyle = '#c9f5cd'
    g.font = '900 46px Geist, system-ui, sans-serif'
    g.fillText('$', x, y + 3)
  }
  // medalhão
  g.save()
  g.beginPath()
  g.ellipse(W / 2, H / 2, 98, 112, 0, 0, 7)
  g.fillStyle = front ? '#d8f8d8' : ink
  g.fill()
  if (front && face) {
    g.clip()
    const f = document.createElement('canvas')
    f.width = f.height = 240
    const q = f.getContext('2d')!
    q.drawImage(face, 0, 0, 240, 240)
    const px = q.getImageData(0, 0, 240, 240)
    const d = px.data
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3] / 255
      let l = (0.35 * d[i] + 0.5 * d[i + 1] + 0.15 * d[i + 2]) / 255
      l = clamp((l - 0.12) * 1.75) * a + 0.95 * (1 - a)
      // linhas de gravura nas sombras
      const y = (i / 4 / 240) | 0
      if (y % 4 < 1 && l < 0.7) l *= 0.72
      d[i] = 15 + l * 201
      d[i + 1] = 74 + l * 174
      d[i + 2] = 45 + l * 171
      d[i + 3] = 255
    }
    q.putImageData(px, 0, 0)
    g.drawImage(f, W / 2 - 114, H / 2 - 110, 228, 228)
  } else {
    g.fillStyle = '#c9f5cd'
    g.font = '900 170px Geist, system-ui, sans-serif'
    g.fillText('$', W / 2, H / 2 + 10)
  }
  g.restore()
  g.strokeStyle = ink
  g.lineWidth = 7
  g.beginPath()
  g.ellipse(W / 2, H / 2, 98, 112, 0, 0, 7)
  g.stroke()
  // selos laterais
  g.lineWidth = 5
  for (const x of [164, W - 164]) {
    g.beginPath()
    g.arc(x, H / 2, 25, 0, 7)
    g.stroke()
    g.beginPath()
    g.arc(x, H / 2, 13, 0, 7)
    g.fillStyle = ink
    g.fill()
  }
  return c
}

/* ---------- o som, todo sintetizado ---------- */
let ac: AudioContext | undefined
let noise: AudioBuffer | undefined
function audio() {
  const AC = window.AudioContext
  if (!AC || isMuted()) return null
  ac ||= new AC()
  ac.resume?.().catch(() => {})
  return ac
}
function score(a: AudioContext, start: number, riser: boolean) {
  const out = a.createGain()
  out.gain.value = 0.62
  const comp = a.createDynamicsCompressor()
  comp.threshold.value = -14
  comp.ratio.value = 5
  out.connect(comp).connect(a.destination)
  if (!noise || noise.sampleRate !== a.sampleRate) {
    noise = a.createBuffer(1, a.sampleRate, a.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const env = (at: number, peak: number, dur: number) => {
    const g = a.createGain()
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(peak, at + 0.003)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    g.connect(out)
    return g
  }
  const hiss = (
    at: number,
    freq: number,
    q: number,
    peak: number,
    dur: number,
  ) => {
    const s = a.createBufferSource()
    s.buffer = noise!
    const f = a.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = freq
    f.Q.value = q
    s.connect(f).connect(env(at, peak, dur))
    s.start(at, Math.random() * 0.6, dur + 0.02)
  }
  const tone = (
    at: number,
    freq: number,
    peak: number,
    dur: number,
    type: OscillatorType = 'sine',
    to = freq,
  ) => {
    const o = a.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(freq, at)
    if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, at + dur)
    o.connect(env(at, peak, dur))
    o.start(at)
    o.stop(at + dur + 0.02)
  }
  const bell = (at: number, freq: number, peak: number, dur: number) => {
    for (const [m, v, d] of [
      [1, 1, 1],
      [2.01, 0.5, 0.7],
      [2.76, 0.4, 0.5],
      [5.4, 0.22, 0.25],
    ])
      tone(at, freq * m, peak * v, dur * d)
  }
  const boom = start + (riser ? T.explode / 1000 : 0.05)
  if (riser) {
    tone(start, 190, 0.35, 0.09, 'triangle', 90)
    // máquina de contar notas acelerando
    let at = start + 0.12
    let gap = 0.085
    while (at < boom - 0.05) {
      const p = (at - start) / (boom - start)
      hiss(at, 1500 + p * 2600, 1.4, 0.7 + p * 1.1, 0.04)
      tone(at, 520 + p * 900, 0.12 + p * 0.12, 0.05, 'triangle')
      at += gap
      gap = Math.max(0.026, gap * 0.93)
    }
  }
  // caixa registradora: "ka" e "tchim"
  tone(boom, 210, 0.8, 0.22, 'sine', 55)
  hiss(boom, 1100, 0.8, 0.9, 0.09)
  hiss(boom + 0.07, 3200, 1, 0.5, 0.06)
  bell(boom + 0.1, 2093, 0.32, 1.1)
  bell(boom + 0.17, 2637, 0.3, 1.5)
  // notas farfalhando e moedas caindo
  for (let i = 0; i < 12; i++)
    hiss(
      boom + 0.1 + i * 0.075,
      rand(2200, 4600),
      0.9,
      0.12 * (1 - i / 14),
      0.07,
    )
  for (let i = 0; i < 15; i++) {
    const at = boom + 0.36 + i * 0.09 + rand(-0.025, 0.025)
    bell(
      at,
      [2794, 3136, 3520, 4186][i % 4] * rand(0.98, 1.02),
      0.11 * (1 - i / 18),
      0.22,
    )
  }
  // três notas subindo: lucro
  ;[1047, 1319, 1568].forEach((f, i) =>
    tone(boom + 0.3 + i * 0.09, f, 0.15, 0.4, 'triangle'),
  )
  return out
}

/* ---------- a explosão ---------- */
type Art = {
  front: HTMLCanvasElement
  back: HTMLCanvasElement
  coins: HTMLImageElement[]
}

function burst(art: Art, x: number, y: number, bill: number) {
  const cv = document.createElement('canvas')
  cv.setAttribute('aria-hidden', 'true')
  cv.style.cssText =
    'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483000'
  document.body.append(cv)
  const vw = innerWidth
  const vh = innerHeight
  const dpr = Math.min(devicePixelRatio || 1, vw < 700 ? 2 : 1.5)
  cv.width = vw * dpr
  cv.height = vh * dpr
  const g = cv.getContext('2d')!
  const n = vw < 700 ? 58 : 96
  const size = bill * (vw < 700 ? 0.3 : 0.4)
  const reach = Math.max(vw, vh * 0.8)
  const parts = Array.from({ length: n }, (_, i) => {
    const coin = i % 6 === 0 && art.coins.length
    const near = i % 11 === 1 // algumas passam perto da câmera
    const ang = rand(0, Math.PI * 2)
    const v = Math.sqrt(rand(0.05, 1)) * reach
    return {
      x,
      y,
      vx: Math.cos(ang) * v * 1.9 + (vw / 2 - x) * 1.7, // abre para o meio da tela
      vy: Math.sin(ang) * v * 1.35 - vh * rand(0.5, 1.5),
      img: coin ? art.coins[i % art.coins.length] : null,
      size:
        size *
        (coin ? rand(0.35, 0.6) : near ? rand(1.7, 2.3) : rand(0.65, 1.15)),
      z: near ? 1 : 0,
      rot: rand(0, 6.3),
      vr: rand(-4, 4),
      tilt: rand(0, 6.3),
      vt: rand(4, 10) * (i % 2 ? 1 : -1),
      ph: rand(0, 6.3),
      fall: vh * (coin ? 1.15 : near ? 0.62 : rand(0.3, 0.52)),
      drag: coin ? 1.5 : 2.6,
    }
  }).sort((a, b) => a.z - b.z || a.size - b.size)

  const STRIPS = 7
  function bent(p: (typeof parts)[number]) {
    const w = p.size
    const h = (w * H) / W
    const face = Math.cos(p.tilt)
    const img = face > 0 ? art.front : art.back
    const flat = Math.max(0.05, Math.abs(face))
    const curl = h * 0.42 * Math.sin(p.ph)
    const sw = W / STRIPS
    const dw = w / STRIPS
    for (let i = 0; i < STRIPS; i++) {
      const y0 = Math.sin((i / STRIPS) * Math.PI) * curl
      const y1 = Math.sin(((i + 1) / STRIPS) * Math.PI) * curl
      g.save()
      g.transform(1, (y1 - y0) / dw, 0, flat, i * dw - w / 2, y0)
      g.drawImage(img, i * sw, 0, sw, H, 0, -h / 2, dw + 0.6, h)
      const shade =
        0.34 * (1 - flat) + 0.16 * Math.sin((i / STRIPS) * 6.28 + p.ph)
      if (shade > 0.03) {
        g.fillStyle = `rgba(5,50,34,${Math.min(0.5, shade)})`
        g.fillRect(0, -h / 2, dw + 0.6, h)
      }
      g.restore()
    }
  }
  let last = performance.now()
  const t0 = last
  function frame(now: number) {
    const dt = Math.min(0.034, Math.max(0, now - last) / 1000)
    last = now
    const age = now - t0
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, vw, vh)
    // clarão
    const f = prog(age, 0, 380)
    if (f < 1) {
      g.globalAlpha = (1 - f) * 0.9
      g.lineWidth = 26 * (1 - f)
      g.strokeStyle = '#d9ffe0'
      g.beginPath()
      g.ellipse(x, y, bill * (0.4 + f * 1.5), bill * (0.3 + f * 1.3), 0, 0, 7)
      g.stroke()
      g.globalAlpha = 1
    }
    let alive = false
    for (const p of parts) {
      const k = Math.exp(-p.drag * dt)
      p.vx *= k
      p.vy = p.fall + (p.vy - p.fall) * k
      p.ph += dt * 5
      p.x += (p.vx + Math.sin(p.ph) * (p.img ? 0 : 55)) * dt
      p.y += p.vy * dt
      p.rot += p.vr * dt
      p.vr *= Math.exp(-0.7 * dt)
      p.tilt += p.vt * dt
      if (p.y > vh + p.size) continue
      alive = true
      g.save()
      g.translate(p.x, p.y)
      const grow = 0.35 + 0.65 * prog(age, 0, 220)
      g.scale(grow, grow)
      g.rotate(p.rot)
      if (p.img) {
        const r = p.size / Math.max(p.img.width, p.img.height)
        g.scale(Math.max(0.12, Math.abs(Math.cos(p.tilt * 0.6))), 1)
        g.drawImage(
          p.img,
          (-p.img.width * r) / 2,
          (-p.img.height * r) / 2,
          p.img.width * r,
          p.img.height * r,
        )
      } else bent(p)
      g.restore()
    }
    if (alive && age < 9000) requestAnimationFrame(frame)
    else cv.remove()
  }
  requestAnimationFrame(frame)
}

/* ---------- o botão ---------- */
export type MoneyShow = {
  /** Termina logo depois da explosão; as notas continuam caindo. */
  play: (at: { x: number; y: number }, onBurst?: () => void) => Promise<void>
  reset: () => void
}

/** Prepara a animação de um botão com `[data-skin]` e `[data-label]`. */
export function createMoneyShow(button: HTMLElement): MoneyShow {
  const label = button.querySelector<HTMLElement>('[data-label]')!
  const skin = button.querySelector<HTMLElement>('[data-skin]')!
  const ready = Promise.all([
    load(`${FILES}/rosto.webp`),
    Promise.all(
      ['moeda1', 'moeda3', 'moeda4'].map((name) =>
        load(`${FILES}/${name}.webp`),
      ),
    ),
    document.fonts?.ready,
  ]).then(([face, coins]): Art => {
    const art = {
      front: drawBill(face, true),
      back: drawBill(face, false),
      coins: coins.filter((coin) => coin !== null),
    }
    art.front.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;opacity:0'
    return art
  })
  let raf = 0

  async function play(
    at: { x: number; y: number },
    onBurst?: () => void,
  ): Promise<void> {
    button.setAttribute('aria-busy', 'true')
    const a = audio() // precisa nascer dentro do clique
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const box = button.getBoundingClientRect()
    // pelo teclado não há posição do clique
    const px = at.x ? at.x - box.left : box.width / 2
    const py = at.y ? at.y - box.top : box.height / 2
    const art = await ready
    // as artes podem demorar, e a pessoa pode ter silenciado nesse meio-tempo
    if (a && !isMuted()) {
      const sound = score(a, a.currentTime + 0.02, !reduced)
      setTimeout(
        whenMuted(() => sound.disconnect()),
        5000,
      )
    }
    if (reduced) {
      skin.style.background = '#6fce89'
      return new Promise((done) => setTimeout(done, 500))
    }
    const w0 = button.offsetWidth
    const h0 = button.offsetHeight
    const w1 = Math.min(330, innerWidth - 56)
    const h1 = (w1 * H) / W
    const green = document.createElement('span')
    green.style.cssText =
      'position:absolute;inset:0;background:linear-gradient(115deg,#b9efc0,#6fce89)'
    skin.append(green, art.front)
    button.style.zIndex = '30'
    // a nota cheia precisa caber na tela, mesmo com o botão perto da borda
    const mid = box.left + box.width / 2
    const room = w1 * 0.6 + 12
    const slide =
      innerWidth > room * 2
        ? Math.min(innerWidth - room, Math.max(room, mid)) - mid
        : innerWidth / 2 - mid
    const far = Math.hypot(w0, h0) + 20
    const t0 = performance.now()
    return new Promise((done) => {
      function frame(now: number) {
        const t = now - t0
        const dye = smooth(prog(t, 60, T.tinta))
        const m = prog(t, T.forma, T.formaDur)
        const shape = m ? back(m) : 0
        const grown = T.forma + T.formaDur
        const swell = prog(t, grown, T.explode - grown)
        green.style.clipPath = m
          ? 'none'
          : `circle(${dye * far}px at ${px}px ${py}px)`
        // a pele cresce a partir do centro, sem empurrar o layout
        const w = w0 + (w1 - w0) * shape
        const h = h0 + (h1 - h0) * shape
        Object.assign(skin.style, {
          inset: 'auto',
          left: `${(w0 - w) / 2}px`,
          top: `${(h0 - h) / 2}px`,
          width: `${w}px`,
          height: `${h}px`,
          borderRadius: `${16 - 9 * clamp(shape)}px`,
        })
        art.front.style.opacity = String(smooth(prog(t, T.forma + 40, 300)))
        label.style.opacity = String(1 - prog(t, T.forma - 90, 110))
        const press = 1 - 0.05 * Math.sin(Math.PI * prog(t, 0, 200))
        const shake = swell * swell * 5
        const pop =
          1 + 0.2 * swell ** 3 - 0.07 * Math.sin(Math.PI * prog(swell, 0, 0.5))
        button.style.transform = `translate(${slide * smooth(m) + Math.sin(t / 13) * shake}px,${Math.cos(t / 17) * shake}px) rotate(${Math.sin(m * Math.PI) * -5 + Math.sin(t / 21) * shake * 0.6}deg) scale(${press * pop})`
        if (t < T.explode) {
          raf = requestAnimationFrame(frame)
          return
        }
        const end = button.getBoundingClientRect()
        button.style.visibility = 'hidden'
        burst(art, end.left + end.width / 2, end.top + end.height / 2, w1)
        onBurst?.()
        setTimeout(done, T.abre - T.explode)
      }
      raf = requestAnimationFrame(frame)
    })
  }

  return {
    play,
    // a explosão segue por cima da página que abriu e some sozinha
    reset() {
      cancelAnimationFrame(raf)
      button.removeAttribute('aria-busy')
      skin.replaceChildren()
      skin.style.cssText = button.style.cssText = label.style.cssText = ''
    },
  }
}
