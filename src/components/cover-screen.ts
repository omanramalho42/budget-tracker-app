import type { MouseEvent } from 'react'

/**
 * Cobre a tela enquanto outra página abre. O elemento fica fora do React porque
 * precisa sobreviver à troca de página: quem chega é que o tira.
 */
type Cover = { element: HTMLElement; covered: Promise<void> }
let cover: Cover | null = null

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const EASE = 'cubic-bezier(.65,0,.25,1)'
/** Se a página nova não avisar que abriu, a tela é liberada assim mesmo. */
const LIMIT = 12_000

/** Clique comum. Com Ctrl, Shift ou o botão do meio, o navegador decide. */
export const plainClick = (event: MouseEvent) =>
  event.button === 0 &&
  !event.defaultPrevented &&
  !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)

/** Termina quando a tela está toda coberta. */
export function coverScreen({
  x,
  y,
  label,
}: {
  x: number
  y: number
  label: string
}) {
  if (cover) return cover.covered
  const element = document.createElement('div')
  element.setAttribute('role', 'status')
  element.className =
    'fixed inset-0 z-[2147482000] grid place-items-center bg-[#1a0b47] text-white'
  element.innerHTML = `
    <div class="grid justify-items-center gap-7">
      <div class="relative size-36">
        <span class="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_32%_26%,#ffb869,#ff8a2b_52%,#f56a0a)]"></span>
        <img src="/monny/rosto.webp" alt="" class="absolute inset-3 size-[7.5rem] rounded-full motion-safe:animate-bounce" />
      </div>
      <p class="text-lg font-bold"></p>
      <span class="h-1.5 w-40 overflow-hidden rounded-full bg-white/15"><i class="block h-full w-1/2 rounded-full bg-[#ff8a2b]"></i></span>
    </div>`
  element.querySelector('p')!.textContent = label
  document.body.append(element)
  const bar = element.querySelector('i')!
  if (!still())
    bar.animate(
      [{ transform: 'translateX(-100%)' }, { transform: 'translateX(200%)' }],
      { duration: 1100, iterations: Infinity, easing: 'ease-in-out' },
    )
  const reach = Math.hypot(
    Math.max(x, innerWidth - x),
    Math.max(y, innerHeight - y),
  )
  const opening = element.animate(
    still()
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [
          { clipPath: `circle(0px at ${x}px ${y}px)` },
          { clipPath: `circle(${reach}px at ${x}px ${y}px)` },
        ],
    { duration: still() ? 120 : 480, easing: EASE },
  )
  const covered = opening.finished.then(
    () => {},
    () => {},
  )
  cover = { element, covered }
  setTimeout(() => {
    if (cover?.element === element) void uncoverScreen()
  }, LIMIT)
  addEventListener('popstate', () => void uncoverScreen(), { once: true })
  return covered
}

/** Mostra a página nova. Sem nada cobrindo a tela, não faz nada. */
export async function uncoverScreen() {
  const current = cover
  if (!current) return
  await current.covered
  if (cover !== current) return
  cover = null
  const { element } = current
  element.style.pointerEvents = 'none'
  await element
    .animate(
      still()
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [
            { clipPath: 'inset(0 0 0 0 round 0)' },
            { clipPath: 'inset(0 0 100% 0 round 0 0 50% 50%)' },
          ],
      { duration: still() ? 120 : 520, easing: EASE, fill: 'forwards' },
    )
    .finished.catch(() => {})
  element.remove()
}
