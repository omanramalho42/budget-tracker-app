import { createPuppet, type Handle, type Pose } from './monny-puppet'

type PoseName = 'perto' | 'toque'

const POSES: Record<PoseName, Pose> = {
  perto: {
    shadow: 0,
    w: 995,
    h: 1376,
    scale: 1,
    x: 497,
    eyes: [
      [366, 484, 106, 120],
      [645, 490, 108, 118],
    ],
    irises: [
      [394, 496],
      [614, 500],
    ],
  },
  toque: {
    shadow: 0,
    w: 995,
    h: 1520,
    // o alto da cabeça sai da tela, e a pata inteira fica à mostra
    rise: 230,
    scale: 1.06,
    x: 497,
    eyes: [
      [388, 658, 112, 132],
      [692, 580, 122, 132],
    ],
    irises: [
      [418, 658],
      [668, 594],
    ],
  },
}
/** Centro da palma em `toque`. */
const PALM = [245, 1130] as const
/** Batidas na tela, em segundos desde que a pata chegou. */
const KNOCKS = [0.25, 0.6, 1.45, 1.8]
const KNOCK_MS = 2900

export type KnockParts = {
  /** Camada sobre a conversa, do tamanho da tela do monitor. */
  glass: HTMLElement
  /** O que treme a cada batida. */
  screen: HTMLElement
  sounds: HTMLElement[]
  rings: HTMLElement[]
}

const SHAKE = [
  { transform: 'none' },
  { transform: 'translate(-5px,3px) rotate(-.5deg)' },
  { transform: 'translate(4px,-2px) rotate(.35deg)' },
  { transform: 'none' },
]

/** O Monny visto de dentro do monitor: chega perto e bate no vidro. */
export function createKnock(
  { glass, screen, sounds, rings }: KnockParts,
  signal: AbortSignal,
) {
  const { sin, exp } = Math
  /** 1 no instante da batida, caindo logo depois. */
  const press = (age: number) =>
    KNOCKS.reduce((most, at) => {
      const since = age - at
      return Math.max(most, since < 0 ? exp(since * 28) : exp(-since * 9))
    }, 0)
  const monny = createPuppet<PoseName>(glass, {
    files: '/monny/conversa',
    poses: POSES,
    first: 'perto',
    still: false,
    signal,
    place(width, height) {
      // cobre a largura toda: a arte é cortada dos lados
      const scale = (width / 995) * 1.03
      const top = Math.max(-40, height / scale - 1376)
      return { scale, floor: (1376 + top) * scale }
    },
    handles(name, { t, age }): Handle[] {
      if (name === 'toque') {
        const hit = press(age)
        return [
          [245, 1090, 430, 420, 0, 0, sin(t * 3) * 0.015, ...PALM, hit * 0.2],
          [418, 658, 106, 118, -14, 12, 0, 0, 0],
          [668, 594, 114, 118, -14, 12, 0, 0, 0],
        ]
      }
      const look = sin(age * 3.4) * 16
      return [
        [110, 850, 230, 260, 0, sin(t * 4) * 9, sin(t * 4) * 0.03, 110, 1100],
        [890, 850, 230, 260, 0, -sin(t * 4) * 9, sin(t * 4) * 0.03, 890, 1100],
        [394, 496, 98, 106, look, 4, 0, 0, 0],
        [614, 500, 98, 106, look, 4, 0, 0, 0],
      ]
    },
  })

  let timers: number[] = []
  const after = (ms: number, run: () => void) =>
    timers.push(window.setTimeout(run, ms))
  const slide = (up: boolean) =>
    glass.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], {
      duration: up ? 520 : 300,
      direction: up ? 'normal' : 'reverse',
      easing: up ? 'cubic-bezier(.2,1.1,.4,1)' : 'ease-out',
    })

  function knock(turn: number) {
    screen.animate(SHAKE, { duration: 170 })
    const [x, y] = monny.point('toque', ...PALM)
    const ring = rings[turn % rings.length]
    ring.animate(
      [
        { transform: `translate(${x}px,${y}px) scale(.4)`, opacity: 0.9 },
        { transform: `translate(${x}px,${y}px) scale(2.3)`, opacity: 0 },
      ],
      { duration: 520, easing: 'ease-out' },
    )
    const sound = sounds[turn % sounds.length]
    const side = turn % 2 ? 1 : -1
    const left = glass.clientWidth * (turn % 2 ? 0.62 : 0.4)
    const top = y - glass.clientHeight * (turn % 2 ? 0.12 : 0.3)
    const at = (scale: number, rise: number) =>
      `translate(${left}px,${top - rise}px) rotate(${side * 9}deg) scale(${scale})`
    sound.animate(
      [
        { transform: at(0.2, 0), opacity: 1 },
        { transform: at(1.2, 6), opacity: 1, offset: 0.2 },
        { transform: at(1, 8), opacity: 1, offset: 0.75 },
        { transform: at(0.9, 26), opacity: 0 },
      ],
      { duration: 640 },
    )
  }

  return {
    ready: monny.ready,
    /** Sobe na tela, espia, bate e desce. */
    play() {
      return new Promise<void>((resolve) => {
        glass.dataset.open = ''
        monny.setPose('perto')
        slide(true)
        after(1900, () => monny.setPose('toque'))
        KNOCKS.forEach((at, i) => after(1900 + at * 1000, () => knock(i)))
        after(1900 + KNOCK_MS, () => {
          hide()
          resolve()
        })
      })
    },
    hide,
  }

  function hide() {
    timers.forEach(clearTimeout)
    timers = []
    if (!('open' in glass.dataset)) return
    slide(false).onfinish = () => delete glass.dataset.open
  }
}
