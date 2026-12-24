import {
  createPuppet,
  type Handle,
  type Pose,
  type PoseMoment,
} from './monny-puppet'

/** Comendo moedas, cheio, cuspindo a que sobrou e de barriga leve. */
export type MealPose = 'come' | 'arroto' | 'cospe' | 'leve'

const scale = 0.484
const POSES: Record<MealPose, Pose> = {
  come: {
    w: 603,
    h: 936,
    scale,
    x: 302,
    eyes: [
      [255, 250, 56, 60],
      [391, 245, 48, 58],
    ],
    irises: [
      [272, 265],
      [381, 260],
    ],
  },
  arroto: {
    unblinking: true,
    w: 618,
    h: 944,
    scale,
    x: 300,
    eyes: [
      [238, 222, 54, 54],
      [368, 205, 46, 46],
    ],
    irises: [],
  },
  cospe: {
    unblinking: true,
    w: 689,
    h: 942,
    scale,
    x: 300,
    eyes: [
      [258, 243, 54, 58],
      [388, 228, 46, 56],
    ],
    irises: [
      [285, 250],
      [374, 242],
    ],
  },
  leve: {
    w: 615,
    h: 937,
    scale,
    x: 318,
    eyes: [
      [230, 235, 50, 58],
      [370, 245, 56, 58],
    ],
    irises: [
      [242, 243],
      [360, 252],
    ],
  },
}

const { sin, abs, exp, max } = Math

/** `belly` vai de 0, vazio, a 1, na meta. */
function handles(
  name: MealPose,
  { t, age, still }: PoseMoment,
  belly: number,
): Handle[] {
  if (still) return []
  if (name === 'come') {
    const chew = abs(sin(age * 11))
    return [
      // o queixo sobe e desce, e as moedas pulam nas patas
      [335, 420, 175, 85, 0, -chew * 15, 0, 0, 0],
      [350, 525, 170, 90, 0, -abs(sin(age * 11 + 0.8)) * 9, 0, 0, 0],
      [110, 590, 130, 130, 0, 0, sin(age * 11) * 0.04, 90, 520],
      [520, 580, 120, 130, 0, 0, -sin(age * 11) * 0.04, 540, 520],
      [272, 265, 52, 54, 5, 9, 0, 0, 0],
      [381, 260, 46, 52, -3, 9, 0, 0, 0],
      [300, 720, 250, 170, 0, 0, 0, 300, 720, belly * 0.12],
    ]
  }
  if (name === 'arroto') {
    const burst = exp(-age * 2.4) * abs(sin(age * 16))
    return [
      [320, 370, 180, 110, 0, burst * 16, 0, 320, 340, burst * 0.1],
      // as patas esfregam a barriga
      [180, 620, 150, 120, sin(t * 3.4) * 9, sin(t * 3.4 + 1.6) * 8, 0, 0, 0],
      [535, 520, 110, 110, -sin(t * 3.4) * 7, sin(t * 3.4) * 9, 0, 0, 0],
      [410, 660, 200, 190, 0, 0, 0, 410, 690, 0.03 + sin(t * 3.4) * 0.03],
    ]
  }
  if (name === 'cospe') {
    // enche as bochechas e solta
    const puff = age < 0.12 ? age / 0.12 : exp(-(age - 0.12) * 5)
    return [
      [220, 370, 130, 100, 0, 0, 0, 230, 370, puff * 0.22],
      [382, 370, 70, 65, puff * 10, 0, 0, 382, 372, puff * 0.3],
      [610, 370, 110, 130, 0, 0, sin(t * 10) * 0.08, 540, 470],
      [400, 660, 190, 180, 0, 0, 0, 400, 690, sin(age * 14) * 0.03 * puff],
    ]
  }
  const pat = max(0, sin(t * 3)) * 9
  return [
    [170, 590, 150, 120, pat, 0, 0, 0, 0],
    [340, 690, 230, 190, 0, 0, 0, 340, 700, belly * 0.2],
    [560, 640, 90, 190, 0, 0, sin(t * 1.7) * 0.03, 540, 480],
    [242, 243, 47, 52, sin(t * 0.8) * 6, 0, 0, 0, 0],
    [360, 252, 52, 52, sin(t * 0.8) * 6, 0, 0, 0, 0],
  ]
}

/** O Monny do cartão de metas. */
export function createMeal(
  stage: HTMLElement,
  options: { still: boolean; signal: AbortSignal },
) {
  let target = 0
  let belly = 0
  const monny = createPuppet(stage, {
    files: '/monny/meta',
    poses: POSES,
    first: 'leve',
    place(width, height) {
      const size = Math.min((height * 0.93) / 456, width / 350)
      return { scale: size, floor: height - 12 * size }
    },
    handles(name: MealPose, moment) {
      belly += (target - belly) * 0.08
      return handles(name, moment, belly)
    },
    ...options,
  })
  return {
    point: monny.point,
    pose: (name: MealPose) => monny.setPose(name),
    /** Engoliu: o corpo dá uma sacudida. */
    gulp: () => monny.jump(9, 0.22),
    fill(level: number) {
      target = level
    },
  }
}

export type MonnyMeal = ReturnType<typeof createMeal>
