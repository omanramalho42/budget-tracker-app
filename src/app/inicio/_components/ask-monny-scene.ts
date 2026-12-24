import type { KnockParts } from './monny-knock'
import { createMonny, type PoseName } from './monny-poses'

export type AskStep = 'today' | 'lunch' | 'confirm' | 'cancel' | 'month'

/** `*trecho*` fica em negrito, como no WhatsApp. */
type Line = {
  ask: string
  reply: string
  buttons?: { label: string; step: AskStep }[]
  next?: AskStep
}

export type AskTexts = {
  lines: Record<AskStep, Line>
  send: string
  again: string
  online: string
  typing: string
  message: string
  finished: string
  day: string
}

export type AskParts = {
  inner: HTMLElement
  stage: HTMLElement
  phone: HTMLElement
  phoneChat: HTMLElement
  phoneInput: HTMLElement
  phoneText: HTMLElement
  buzzes: HTMLElement[]
  alarm: HTMLElement
  status: HTMLElement
  chat: HTMLElement
  field: HTMLElement
  send: HTMLButtonElement
  sendLabel: HTMLElement
  plane: HTMLElement
} & KnockParts

const READ =
  '<svg viewBox="0 0 22 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m1.5 7.5 4 4 8-9M10 10.5l1 1 8.5-9"/></svg>'
/** Tempo sem mensagem até ele guardar o celular. */
const IDLE = 7000
/** Tempo parado até ele vir bater na tela. */
const BORED = 60_000
const ACTIVITY = [
  'pointermove',
  'pointerdown',
  'keydown',
  'wheel',
  'touchmove',
  'scroll',
] as const

const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value))
const mix = (a: number, b: number, t: number) => a + (b - a) * t

function write(target: HTMLElement, text: string) {
  text.split('*').forEach((part, i) => {
    if (i % 2) {
      const bold = document.createElement('b')
      bold.textContent = part
      target.append(bold)
    } else target.append(part)
  })
}

/** A conversa inteira: do Enviar à resposta, com o Monny no celular. */
export function startAsk(
  parts: AskParts,
  styles: Record<string, string>,
  texts: AskTexts,
  { signal, locale }: { signal: AbortSignal; locale: string },
) {
  const { stage, phone, chat, field, send } = parts
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const clock = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
  })
  const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))

  /** Muda quando a conversa recomeça; o que estava em andamento para. */
  let round = 0
  let current: AskStep | null = 'today'
  let busy = false
  let holding = false
  let hand: PoseName = 'digitaA'
  let idle = 0
  const phoneOpen = () => phone.style.opacity === '1'

  const monny = createMonny(stage, {
    still,
    signal,
    targetX() {
      if (!phoneOpen() && !(holding && busy)) return 0
      const room = phone.offsetWidth * (stage.clientWidth < 430 ? 0.44 : 0.5)
      return hand === 'digitaA' ? -room : room
    },
  })

  const toEnd = () =>
    chat.scrollTo({
      top: chat.scrollHeight,
      behavior: still ? 'auto' : 'smooth',
    })
  function appear(target: HTMLElement, options?: KeyframeAnimationOptions) {
    if (still) return
    target.animate(
      [
        { opacity: 0, transform: 'translateY(14px) scale(.8)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 320, easing: 'cubic-bezier(.2,1.5,.4,1)', ...options },
    )
  }
  function bubble(text: string, who: 'eu' | 'ele') {
    const item = document.createElement('li')
    item.className = styles[who]
    write(item, text)
    const time = document.createElement('small')
    time.append(clock.format(new Date()))
    if (who === 'eu') time.insertAdjacentHTML('beforeend', READ)
    item.append(time)
    chat.append(item)
    toEnd()
    return item
  }
  const choices = () => chat.querySelector(`.${styles.botoes}`)
  function allow(on: boolean) {
    send.disabled = !on
    choices()
      ?.querySelectorAll('button')
      .forEach((button) => (button.disabled = !on))
  }
  /** Deixa a próxima mensagem escrita no campo. */
  async function prepare(step: AskStep, mine: number) {
    current = step
    const text = texts.lines[step].ask
    field.className = ''
    for (let i = still ? text.length : 1; i <= text.length; i++) {
      field.textContent = text.slice(0, i)
      await wait(20)
      if (mine !== round) return
    }
    allow(true)
  }

  /** A mensagem sai do monitor e cai no pelo dele. */
  async function fly() {
    if (still) return
    const box = parts.inner.getBoundingClientRect()
    const from = send.getBoundingClientRect()
    const area = stage.getBoundingClientRect()
    const [x, y] = monny.point(
      'aviso',
      holding ? 200 : 265,
      holding ? 250 : 285,
    )
    const x0 = from.left - box.left
    const y0 = from.top - box.top
    const x1 = area.left - box.left + x - 22
    const y1 = area.top - box.top + y - 18
    const frames = Array.from({ length: 17 }, (_, i) => {
      const t = i / 16
      const arc = Math.sin(Math.PI * t)
      return {
        transform: `translate(${mix(x0, x1, t)}px,${mix(y0, y1, t) - arc * 110}px) scale(${mix(1.1, 0.6, t)}) rotate(${-25 * arc}deg)`,
        opacity: t > 0.95 ? 0 : 1,
      }
    })
    await parts.plane
      .animate(frames, { duration: 560, easing: 'ease-in-out' })
      .finished.catch(() => {})
  }
  function buzz(ms: number) {
    if (still) return
    const spots = [
      [150, 300, -16],
      [345, 262, 14],
    ]
    parts.buzzes.forEach((word, i) => {
      const [x, y, turn] = spots[i]
      const [left, top] = monny.point('aviso', x, y)
      const w = word.offsetWidth
      const frames = Array.from({ length: 21 }, (_, j) => {
        const t = j / 20
        const side = j % 2 ? 1 : -1
        const at = clamp(left - w / 2 + side * 4, 2, stage.clientWidth - w - 2)
        return {
          transform: `translate(${at}px,${top - word.offsetHeight / 2 - t * 22}px) rotate(${turn + side * 5}deg) scale(${Math.min(1, t * 5)})`,
          opacity: t < 0.8 ? 1 : (1 - t) * 5,
        }
      })
      word.animate(frames, { duration: ms - i * 140, delay: i * 140 })
    })
  }
  /** Um sinal que salta da cabeça dele. */
  function exclaim(
    mark: string,
    [x, y]: readonly [number, number],
    duration: number,
  ) {
    if (still) return null
    const { alarm } = parts
    alarm.textContent = mark
    const at = (scale: number, dy: number, turn: number) =>
      `translate(${x - alarm.offsetWidth / 2}px,${Math.max(0, y - alarm.offsetHeight + dy)}px) scale(${scale}) rotate(${turn}deg)`
    return alarm.animate(
      [
        { opacity: 1, transform: at(0.1, 30, -20) },
        { opacity: 1, transform: at(1.25, -8, 8), offset: 0.25 },
        { opacity: 1, transform: at(1, 0, -3), offset: 0.4 },
        { opacity: 1, transform: at(1, 0, 4), offset: 0.8 },
        { opacity: 0, transform: at(0.6, -20, 0) },
      ],
      { duration },
    )
  }

  /** O celular ampliado fica do lado da mão que segura o aparelho. */
  function phoneSpot() {
    const w = phone.offsetWidth
    const area = stage.clientWidth
    const scale = Math.min((stage.clientHeight * 0.84) / 455, area / 556)
    const x = Math.min(
      area - w,
      area / 2 - w * (area < 430 ? 0.44 : 0.5) + 158 * scale,
    )
    const y = Math.max(0, (stage.clientHeight - phone.offsetHeight) * 0.42)
    return [hand === 'digitaA' ? x : area - w - x, y] as const
  }
  function fromHand(dx?: number) {
    const [x, y] = monny.point(hand, hand === 'digitaA' ? 270 : 70, 290, dx)
    return `translate(${x - phone.offsetWidth / 2}px,${y - phone.offsetHeight * 0.6}px)`
  }
  function openPhone() {
    const side = hand === 'digitaA' ? 1 : -1
    const [x, y] = phoneSpot()
    const room = phone.offsetWidth * (stage.clientWidth < 430 ? 0.44 : 0.5)
    const place = `translate(${x}px,${y}px) rotate(${side * 3}deg)`
    phone.style.transform = place
    phone.style.opacity = '1'
    if (still) return
    phone.animate(
      [
        {
          transform: `${fromHand(-side * room)} rotate(${side * 25}deg) scale(.1)`,
          opacity: 0,
        },
        { opacity: 1, offset: 0.2 },
        { transform: place, opacity: 1 },
      ],
      { duration: 460, easing: 'cubic-bezier(.2,1.25,.4,1)' },
    )
  }
  function closePhone() {
    if (!phoneOpen()) return
    const from = phone.style.transform
    phone.style.opacity = '0'
    if (still) return
    phone.animate(
      [
        { transform: from, opacity: 1 },
        { transform: `${fromHand()} scale(.1)`, opacity: 0.4 },
      ],
      { duration: 260, easing: 'ease-in' },
    )
  }
  function phoneSays(text: string, who: 'veio' | 'foi') {
    const line = document.createElement('p')
    line.className = styles[who]
    write(line, text)
    parts.phoneChat.append(line)
    appear(line)
  }
  function stopTyping() {
    monny.setTyping(false)
    parts.phoneText.className = ''
    parts.phoneText.textContent = ''
  }

  /** Ninguém mandou mais nada: o celular volta para o pelo. */
  async function putAway(mine: number, finished = false) {
    holding = false
    hand = 'digitaA'
    monny.setPose('guarda', 1)
    await wait(1250)
    if (mine !== round || holding || (busy && !finished)) return
    monny.setPose(finished ? 'fim' : 'espera')
    if (finished) monny.jump(34, 0.45)
  }

  /** Muda quando alguém volta a mexer na conversa. */
  let visit = 0
  let knocking = false
  let bored = 0
  let doubt: Animation | null = null
  let watching = false
  let knock: ReturnType<typeof import('./monny-knock').createKnock> | null =
    null

  /** Ninguém respondeu: ele estranha, vem até a tela e bate nela. */
  async function callOut() {
    if (busy || holding || knocking || document.hidden) return waitBored()
    knocking = true
    const mine = ++visit
    const alive = () => mine === visit && !signal.aborted
    try {
      const { createKnock } = await import('./monny-knock')
      if (!alive()) return
      knock ??= createKnock(parts, signal)
      await Promise.all([monny.prepare(), knock.ready])
      if (!alive()) return
      monny.setPose('duvida')
      doubt = exclaim('?', monny.point('duvida', 300, 0), 2000)
      await wait(2300)
      if (!alive()) return
      stage.classList.add(styles.saiu)
      await wait(320)
      if (!alive()) return
      await knock.play()
      if (!alive()) return
      stage.classList.remove(styles.saiu)
      monny.setPose('tchau')
      monny.jump(26, 0.4)
      await wait(2800)
      if (alive()) settle()
    } catch (error) {
      console.warn('Animação do Monny indisponível', error)
      if (alive()) settle()
    }
  }
  /** Volta a esperar, de onde quer que ele esteja. */
  function settle() {
    if (!knocking) return
    visit++
    knocking = false
    doubt?.cancel()
    knock?.hide()
    stage.classList.remove(styles.saiu)
    monny.setPose(current ? 'espera' : 'fim')
    waitBored()
  }
  function waitBored() {
    clearTimeout(bored)
    if (watching && !still && !signal.aborted)
      bored = window.setTimeout(() => void callOut(), BORED)
  }

  async function say(step: AskStep) {
    if (busy) return
    settle()
    busy = true
    clearTimeout(idle)
    const mine = round
    const alive = () => mine === round
    const line = texts.lines[step]
    allow(false)
    choices()?.remove()
    field.className = styles.vazio
    field.textContent = texts.message
    const sent = bubble(line.ask, 'eu')
    appear(sent, { duration: 240 })
    await fly()
    if (!alive()) return

    if (holding) {
      // já está com o celular: só um pulinho, e troca de mão
      hand = hand === 'digitaA' ? 'digitaB' : 'digitaA'
      monny.setPose(hand)
      monny.jump(26, 0.36)
      await wait(420)
    } else {
      monny.setPose('aviso')
      buzz(1250)
      await wait(1250)
      if (!alive()) return
      monny.setPose('susto')
      monny.jump(58, 0.72)
      exclaim('!', monny.point('susto', 249, -14), 760)
      await wait(800)
      if (!alive()) return
      monny.setPose('guarda', -1)
      await wait(720)
      if (!alive()) return
      holding = true
      monny.setPose(hand)
      await wait(180)
    }
    if (!alive()) return

    sent.classList.add(styles.lida)
    phoneSays(line.ask, 'veio')
    openPhone()
    await wait(480)
    if (!alive()) return
    parts.status.textContent = texts.typing
    const dots = document.createElement('li')
    dots.className = styles.ele
    dots.id = styles.digita
    dots.setAttribute('aria-hidden', 'true')
    dots.innerHTML = '<i></i><i></i><i></i>'
    chat.append(dots)
    toEnd()
    appear(dots)

    // letra por letra na tela do celular
    const letters = Array.from(line.reply.replaceAll('*', ''))
    const length = clamp(letters.length * 24, 1300, 2900)
    const start = performance.now()
    parts.phoneText.className = styles.cur
    monny.setTyping(true)
    for (let n = 0; n < letters.length; ) {
      const done = (performance.now() - start) / length
      n = Math.min(letters.length, Math.ceil(done * letters.length) + 1)
      parts.phoneText.textContent = letters.slice(0, n).join('')
      await wait(45)
      if (!alive()) return stopTyping()
    }
    monny.setTyping(false)
    await wait(260)
    parts.phoneInput.classList.add(styles.toque)
    await wait(170)
    parts.phoneInput.classList.remove(styles.toque)
    stopTyping()
    if (!alive()) return
    phoneSays(line.reply, 'foi')
    await wait(340)
    if (!alive()) return
    dots.remove()
    parts.status.textContent = texts.online
    appear(bubble(line.reply, 'ele'))
    monny.cheer()

    if (line.buttons) {
      const row = document.createElement('li')
      row.className = styles.botoes
      for (const { label, step: choice } of line.buttons) {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = label
        button.disabled = true
        button.addEventListener('click', () => void say(choice), { signal })
        row.append(button)
      }
      chat.append(row)
      toEnd()
      appear(row, { delay: 120, fill: 'backwards' })
    }
    await wait(1100)
    if (!alive()) return
    closePhone()
    if (line.next) {
      busy = false
      void prepare(line.next, mine)
      idle = window.setTimeout(() => {
        if (alive() && !busy) void putAway(mine)
      }, IDLE)
      return
    }
    await wait(700)
    if (!alive()) return
    await putAway(mine, true)
    if (!alive()) return
    field.textContent = texts.finished
    send.className = styles.refaz
    parts.sendLabel.textContent = texts.again
    send.disabled = false
    current = null
  }

  function begin() {
    settle()
    round++
    clearTimeout(idle)
    busy = holding = false
    hand = 'digitaA'
    current = 'today'
    const day = document.createElement('li')
    day.className = styles.dia
    day.textContent = texts.day
    chat.replaceChildren(day)
    parts.status.textContent = texts.online
    parts.sendLabel.textContent = texts.send
    parts.phoneChat.textContent = ''
    send.className = field.className = ''
    field.textContent = texts.lines.today.ask
    closePhone()
    stopTyping()
    allow(true)
    monny.setPose('espera')
  }

  send.addEventListener(
    'click',
    () => (current ? void say(current) : begin()),
    {
      signal,
    },
  )
  const resize = new ResizeObserver(() => {
    if (!phoneOpen()) return
    const [x, y] = phoneSpot()
    phone.style.transform = `translate(${x}px,${y}px)`
  })
  resize.observe(stage)
  // tocar, rolar ou digitar traz a conversa de volta na hora
  for (const name of ACTIVITY)
    addEventListener(
      name,
      () => {
        if (!knocking) waitBored()
        else if (name !== 'pointermove') settle()
      },
      { signal, passive: true, capture: true },
    )
  const watcher = new IntersectionObserver(
    (entries) => {
      watching = entries[entries.length - 1].isIntersecting
      if (watching) waitBored()
      else {
        settle()
        clearTimeout(bored)
      }
    },
    { threshold: 0.5 },
  )
  watcher.observe(parts.screen)
  signal.addEventListener('abort', () => {
    round++
    visit++
    clearTimeout(idle)
    clearTimeout(bored)
    knock?.hide()
    resize.disconnect()
    watcher.disconnect()
  })
  begin()
}
