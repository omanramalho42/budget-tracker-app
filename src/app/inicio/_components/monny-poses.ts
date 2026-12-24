import {
  clamp,
  createPuppet,
  ease,
  mix,
  type Handle,
  type Pose,
  type PoseMoment,
} from './monny-puppet'

const FILES = '/monny/conversa'

export type PoseName =
  | 'aviso'
  | 'susto'
  | 'digitaA'
  | 'digitaB'
  | 'guarda'
  | 'espera'
  | 'fim'
  | 'duvida'
  | 'tchau'

const POSES: Record<PoseName, Pose> = {
  aviso: {
    sway: true,
    w: 394,
    h: 445,
    scale: 1,
    x: 195,
    eyes: [
      [183, 147, 35, 37],
      [252, 150, 28, 34],
    ],
    irises: [
      [192, 159],
      [248, 161],
    ],
  },
  susto: {
    unblinking: true,
    w: 451,
    h: 438,
    scale: 1.02,
    x: 235,
    eyes: [
      [182, 131, 27, 35],
      [250, 135, 31, 31],
    ],
    irises: [
      [185, 139],
      [236, 146],
    ],
  },
  digitaA: {
    w: 331,
    h: 453,
    scale: 1,
    x: 160,
    eyes: [
      [149, 142, 31, 34],
      [222, 144, 24, 30],
    ],
    irises: [
      [159, 152],
      [219, 154],
    ],
  },
  digitaB: {
    w: 325,
    h: 457,
    scale: 0.99,
    x: 172,
    eyes: [
      [110, 150, 24, 31],
      [181, 146, 32, 32],
    ],
    irises: [
      [112, 161],
      [169, 160],
    ],
  },
  guarda: {
    w: 639,
    h: 760,
    scale: 0.585,
    x: 324,
    eyes: [
      [263, 242, 52, 55],
      [398, 257, 51, 54],
    ],
    irises: [
      [277, 261],
      [383, 273],
    ],
  },
  espera: {
    w: 1854,
    h: 1495,
    scale: 0.295,
    x: 915,
    eyes: [
      [802, 490, 97, 100],
      [1071, 538, 98, 100],
    ],
    irises: [
      [825, 512],
      [1042, 540],
    ],
  },
  fim: {
    shadow: 215,
    w: 1863,
    h: 1392,
    scale: 0.275,
    x: 958,
    eyes: [
      [768, 521, 100, 112],
      [1013, 563, 101, 112],
    ],
    irises: [
      [787, 540],
      [1010, 575],
    ],
  },
  duvida: {
    unblinking: true,
    w: 616,
    h: 753,
    scale: 0.585,
    x: 336,
    eyes: [
      [248, 260, 44, 40],
      [370, 238, 44, 40],
    ],
    irises: [
      [262, 247],
      [356, 231],
    ],
  },
  tchau: {
    w: 631,
    h: 741,
    scale: 0.585,
    x: 286,
    eyes: [
      [230, 210, 45, 52],
      [350, 225, 45, 47],
    ],
    irises: [
      [243, 218],
      [336, 227],
    ],
  },
}

function handles(
  name: PoseName,
  { t, age, direction, typing, still }: PoseMoment,
): Handle[] {
  if (still && name !== 'guarda') return []
  const wide = innerWidth > 860
  const { sin, PI, abs } = Math
  const list: Handle[] = []
  const tap = typing ? Math.max(0, sin(t * 21)) : 0
  const sway = typing ? sin(t * 10.5) * 0.02 : 0
  const mouth = typing ? sin(t * 9) * 3 : 0
  if (name === 'aviso') {
    const buzz = clamp(age * 4) * (age < 1.3 ? 1 : 0)
    list.push(
      [
        266,
        286,
        62,
        58,
        sin(t * 71) * 3.2 * buzz,
        sin(t * 83) * 2.6 * buzz,
        sin(t * 63) * 0.1 * buzz,
        266,
        300,
      ],
      [335, 140, 75, 95, 0, 0, sin(t * 15) * 0.045, 345, 215],
      [40, 320, 60, 110, 0, 0, sin(t * 3) * 0.05, 75, 230],
    )
  }
  if (name === 'susto')
    list.push(
      [45, 150, 95, 90, 0, 0, sin(t * 34) * 0.13, 100, 215],
      [402, 205, 90, 85, 0, 0, -sin(t * 34 + 1) * 0.13, 345, 255],
      [65, 362, 100, 75, 0, 0, sin(t * 26) * 0.1, 140, 360],
      [205, 215, 80, 50, 0, sin(t * 40) * 2.5, 0, 0, 0],
    )
  if (name === 'digitaA')
    list.push(
      [190, 295, 62, 48, tap * 7, tap * 7, 0, 0, 0],
      [275, 290, 70, 75, -tap * 1.5, sin(t * 2) * 2, sway, 275, 320],
      [176, 232, 85, 34, 0, mouth, 0, 0, 0],
    )
  if (name === 'digitaB')
    list.push(
      [140, 292, 58, 46, -tap * 7, tap * 7, 0, 0, 0],
      [62, 290, 68, 75, tap * 1.5, sin(t * 2) * 2, -sway, 62, 320],
      [160, 232, 85, 34, 0, mouth, 0, 0, 0],
    )
  if (name === 'guarda') {
    // tira o celular do pelo (-1) ou guarda de volta (1)
    const out = direction < 0
    const k = ease(clamp(age / (out ? 0.6 : 0.95)))
    list.push([
      205,
      488,
      175,
      98,
      out ? mix(6, -8, k) : mix(-8, 8, k),
      still ? 0 : out ? mix(24, -22, k) : mix(-22, 28, k),
      still ? 0 : out ? mix(0.05, -0.1, k) : mix(-0.1, 0.06, k),
      120,
      470,
    ])
    if (!out)
      list.push([
        470,
        510,
        110,
        120,
        0,
        -abs(sin(clamp((age - 0.85) / 0.4) * PI * 2)) * 22,
        0,
        0,
        0,
      ])
  }
  if (name === 'espera')
    list.push(
      [110, 680, 330, 230, 0, 0, sin(t * 2.1) * 0.07, 420, 860],
      [1720, 780, 330, 230, 0, 0, -sin(t * 2.1 + 0.6) * 0.07, 1420, 900],
    )
  if (name === 'fim') {
    const waving = age < 3.2
    list.push(
      [
        190,
        540,
        330,
        330,
        0,
        0,
        sin(t * (waving ? 9 : 3)) * 0.15 * (waving ? 1 : 0.35),
        350,
        860,
      ],
      [1600, 740, 230, 200, 0, 0, sin(t * 3) * 0.12, 1480, 900],
    )
  }
  // coça a cabeça com a pata
  if (name === 'duvida')
    list.push([
      75,
      250,
      110,
      190,
      sin(t * 13) * 3,
      sin(t * 13) * 7,
      sin(t * 13) * 0.035,
      100,
      400,
    ])
  if (name === 'tchau')
    list.push([560, 370, 105, 160, 0, 0, sin(t * 9) * 0.17, 490, 455])
  // os olhos seguem o que importa: a conversa, ou o celular na mão
  const pose = POSES[name]
  const reach = pose.eyes[0][2] * 0.13
  let look = [0, 0]
  if (name === 'espera' || name === 'fim')
    look = [
      reach * (wide ? 1.2 : 0.1) + sin(t * 0.7) * reach * 0.5,
      reach * (wide ? 0.1 : 1.1),
    ]
  else if (typing)
    look = [name === 'digitaA' ? reach * 0.8 : -reach * 0.8, reach * 0.8]
  if (look[0] || look[1])
    pose.irises.forEach(([x, y], i) =>
      list.push([
        x,
        y,
        pose.eyes[i][2] * 0.95,
        pose.eyes[i][3] * 0.9,
        look[0],
        look[1],
        0,
        0,
        0,
      ]),
    )
  return list
}

/** O Monny da conversa, nas poses em que ele espera, lê e responde. */
export const createMonny = (
  stage: HTMLElement,
  options: { still: boolean; signal: AbortSignal; targetX: () => number },
) =>
  createPuppet<PoseName>(stage, {
    files: FILES,
    poses: POSES,
    first: 'espera',
    later: ['duvida', 'tchau'],
    handles,
    place(width, height) {
      const scale = Math.min((height * 0.84) / 455, width / 556)
      return { scale, floor: height - 18 * scale }
    },
    ...options,
  })
