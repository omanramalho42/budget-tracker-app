/*
 * Os efeitos da página, todos sintetizados: nada para baixar. Cada um é uma
 * função que agenda o som a partir do instante `at`, em segundos.
 */
type Shape = {
  /** Volume no pico. */
  peak: number
  /** Duração, em segundos. */
  length: number
  attack?: number
}

const { random } = Math
const between = (low: number, high: number) => low + random() * (high - low)

/** Um segundo de chiado, que serve a todos os efeitos. */
export function createNoise(audio: BaseAudioContext) {
  const noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = random() * 2 - 1
  return noise
}

export function createKit(
  audio: BaseAudioContext,
  out: AudioNode,
  noise = createNoise(audio),
) {
  function envelope(at: number, { peak, length, attack = 0.004 }: Shape) {
    const gain = audio.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(peak, at + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    gain.connect(out)
    return gain
  }
  /** Ruído filtrado, que pode ir de um tom a outro. */
  function hiss(
    at: number,
    shape: Shape,
    from: number,
    to = from,
    q = 1,
    type: BiquadFilterType = 'bandpass',
  ) {
    const source = audio.createBufferSource()
    source.buffer = noise
    source.loop = true
    const filter = audio.createBiquadFilter()
    filter.type = type
    filter.Q.value = q
    filter.frequency.setValueAtTime(from, at)
    filter.frequency.exponentialRampToValueAtTime(to, at + shape.length)
    source.connect(filter).connect(envelope(at, shape))
    source.start(at, random())
    source.stop(at + shape.length + 0.02)
  }
  function tone(
    at: number,
    shape: Shape,
    from: number,
    to = from,
    type: OscillatorType = 'sine',
  ) {
    const source = audio.createOscillator()
    source.type = type
    source.frequency.setValueAtTime(from, at)
    source.frequency.exponentialRampToValueAtTime(to, at + shape.length)
    source.connect(envelope(at, shape))
    source.start(at)
    source.stop(at + shape.length + 0.02)
    return source
  }
  /** Metal: parciais que não são múltiplas exatas da nota. */
  function clink(at: number, note: number, peak: number, length = 0.5) {
    for (const [ratio, level, life] of [
      [1, 1, 1],
      [2.76, 0.45, 0.5],
      [5.4, 0.25, 0.22],
      [8.9, 0.12, 0.1],
    ])
      tone(at, { peak: peak * level, length: length * life }, note * ratio)
    hiss(at, { peak: peak * 0.7, length: 0.02 }, 6500)
  }
  /** Grãos de comida quebrando. */
  function crunch(at: number, peak: number, length: number) {
    const grains = Math.round(length * 130)
    for (let i = 0; i < grains; i++)
      hiss(
        at + random() ** 1.4 * length,
        { peak: peak * between(0.35, 1), length: between(0.008, 0.028) },
        between(900, 4200),
        undefined,
        2.5,
      )
  }
  /** Lábios que se descolam: um estalo molhado. */
  function smack(at: number, peak: number) {
    hiss(at, { peak, length: 0.06, attack: 0.012 }, 650, 2600, 5)
    tone(at + 0.045, { peak: peak * 0.7, length: 0.045 }, 420, 1250)
    hiss(at + 0.05, { peak: peak * 0.6, length: 0.018 }, 3200, 1500, 2)
  }

  return {
    coinIn(at: number) {
      hiss(at, { peak: 0.12, length: 0.05 }, 2400)
      clink(at, 1976, 0.2, 0.16)
      clink(at + 0.075, 2637, 0.24, 0.55)
    },
    moneyIn(at: number) {
      ;[1319, 1568, 2093, 2637].forEach((note, i) =>
        clink(at + i * 0.07, note, 0.15 + i * 0.025, 0.25 + i * 0.12),
      )
    },
    moneyOut(at: number) {
      // notas contadas depressa, e a moeda que desce
      for (let i = 0; i < 6; i++)
        hiss(
          at + i * 0.045,
          { peak: 0.5 - i * 0.03, length: 0.035 },
          3000 - i * 260,
          1500 - i * 120,
          1.2,
        )
      ;[1760, 1319, 988].forEach((note, i) =>
        clink(at + 0.14 + i * 0.1, note, 0.15, 0.24),
      )
      tone(at + 0.42, { peak: 0.3, length: 0.18 }, 190, 95, 'triangle')
    },
    munch(at: number) {
      ;[0, 0.28, 0.56, 0.84].forEach((wait, i) => {
        crunch(at + wait, 0.5 - i * 0.07, 0.09)
        tone(at + wait, { peak: 0.35, length: 0.07 }, 150, 70)
        smack(at + wait + 0.15, 0.3)
      })
    },
    burp(at: number) {
      const throat = audio.createGain()
      throat.gain.setValueAtTime(0.0001, at)
      throat.gain.exponentialRampToValueAtTime(0.4, at + 0.05)
      throat.gain.setValueAtTime(0.4, at + 0.3)
      throat.gain.exponentialRampToValueAtTime(0.0001, at + 0.62)
      const mouth = audio.createBiquadFilter()
      mouth.type = 'lowpass'
      mouth.Q.value = 5
      mouth.frequency.setValueAtTime(380, at)
      mouth.frequency.linearRampToValueAtTime(820, at + 0.2)
      mouth.frequency.linearRampToValueAtTime(320, at + 0.6)
      // o ronco vem do volume que treme
      const rattle = audio.createGain()
      rattle.gain.value = 0.6
      const shake = audio.createOscillator()
      shake.type = 'square'
      shake.frequency.setValueAtTime(34, at)
      shake.frequency.linearRampToValueAtTime(21, at + 0.6)
      const depth = audio.createGain()
      depth.gain.value = 0.4
      shake.connect(depth).connect(rattle.gain)
      const voice = audio.createOscillator()
      voice.type = 'sawtooth'
      voice.frequency.setValueAtTime(82, at)
      voice.frequency.linearRampToValueAtTime(118, at + 0.16)
      voice.frequency.linearRampToValueAtTime(64, at + 0.6)
      voice.connect(rattle).connect(mouth).connect(throat).connect(out)
      for (const source of [voice, shake]) {
        source.start(at)
        source.stop(at + 0.65)
      }
    },
    party(at: number) {
      ;[1047, 1319, 1568, 2093].forEach((note, i) =>
        clink(at + i * 0.085, note, 0.2, i === 3 ? 0.9 : 0.35),
      )
      for (let i = 0; i < 9; i++)
        clink(at + 0.4 + i * 0.06, between(2300, 4200), 0.045, 0.2)
    },
    spit(at: number) {
      hiss(at, { peak: 0.8, length: 0.07, attack: 0.002 }, 5200, 1200, 0.8)
      tone(at + 0.01, { peak: 0.55, length: 0.1 }, 640, 150)
      clink(at + 0.13, 2349, 0.13, 0.25)
      clink(at + 0.56, 1760, 0.17, 0.3)
      clink(at + 0.68, 1865, 0.09, 0.2)
    },
    spitMany(at: number) {
      for (let i = 0; i < 4; i++) {
        const next = at + i * 0.13
        hiss(next, { peak: 0.7, length: 0.06, attack: 0.002 }, 5000, 1300, 0.8)
        tone(next, { peak: 0.5, length: 0.08 }, 620 + i * 60, 170)
        clink(next + 0.55, between(1650, 2500), 0.15, 0.3)
        clink(next + 0.66, between(1650, 2500), 0.08, 0.2)
      }
    },
    /** Escorrega, cai no chão 0,4 s depois e espalha as moedas. */
    fall(at: number) {
      tone(at, { peak: 0.24, length: 0.42, attack: 0.03 }, 1250, 260)
      const hit = at + 0.4
      tone(hit, { peak: 0.8, length: 0.36 }, 135, 36)
      hiss(hit, { peak: 1.1, length: 0.16 }, 520, 110, 0.7, 'lowpass')
      crunch(hit, 0.2, 0.07)
      for (let i = 0; i < 7; i++)
        clink(
          hit + 0.1 + i * 0.075 + random() * 0.04,
          between(1500, 3300),
          0.1,
          0.3,
        )
    },
    rise(at: number) {
      tone(at, { peak: 0.34, length: 0.26, attack: 0.03 }, 170, 620, 'triangle')
      tone(at + 0.6, { peak: 0.4, length: 0.12 }, 150, 70)
    },
    boing(at: number) {
      const spring = tone(at, { peak: 0.5, length: 0.42 }, 330, 165, 'triangle')
      const wobble = audio.createOscillator()
      wobble.frequency.setValueAtTime(26, at)
      wobble.frequency.linearRampToValueAtTime(11, at + 0.42)
      const depth = audio.createGain()
      depth.gain.setValueAtTime(110, at)
      depth.gain.linearRampToValueAtTime(8, at + 0.42)
      wobble.connect(depth).connect(spring.frequency)
      wobble.start(at)
      wobble.stop(at + 0.44)
    },
    startle(at: number) {
      tone(at, { peak: 0.36, length: 0.2, attack: 0.02 }, 420, 1500, 'triangle')
      tone(at + 0.2, { peak: 0.28, length: 0.24 }, 1500, 900, 'triangle')
    },
    paper(at: number) {
      for (let i = 0; i < 5; i++)
        hiss(
          at + i * 0.05,
          { peak: between(0.2, 0.45), length: 0.06, attack: 0.015 },
          between(2500, 5200),
          between(1800, 3600),
          0.9,
        )
    },
    whoosh(at: number) {
      hiss(at, { peak: 0.95, length: 0.3, attack: 0.1 }, 500, 2600, 1.4)
    },
    /** Papel sugado para dentro da boca. */
    slurp(at: number) {
      hiss(at, { peak: 0.5, length: 0.24, attack: 0.16 }, 700, 3400, 4)
      tone(at + 0.2, { peak: 0.36, length: 0.08 }, 260, 720)
    },
    /** A mordida grande. */
    chomp(at: number) {
      tone(at, { peak: 1, length: 0.24 }, 170, 42)
      hiss(at, { peak: 1, length: 0.05 }, 1900, 900, 0.9)
      crunch(at, 0.95, 0.24)
      crunch(at + 0.13, 0.5, 0.14)
      smack(at + 0.3, 0.5)
    },
    /** Uma mastigada de boca cheia. */
    chew(at: number) {
      crunch(at, 0.6, 0.12)
      tone(at, { peak: 0.5, length: 0.09 }, 140, 62)
      smack(at + 0.13, 0.55)
      smack(at + 0.21, 0.3)
    },
    gulp(at: number) {
      tone(at, { peak: 0.75, length: 0.12, attack: 0.02 }, 330, 120)
      tone(at + 0.11, { peak: 0.65, length: 0.12, attack: 0.01 }, 130, 430)
      hiss(at + 0.09, { peak: 0.2, length: 0.06 }, 700, 300, 3)
    },
  }
}

export type SoundName = keyof ReturnType<typeof createKit>
