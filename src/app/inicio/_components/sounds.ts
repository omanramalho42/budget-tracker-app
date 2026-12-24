'use client'

import { useSyncExternalStore } from 'react'

import { createKit, createNoise, type SoundName } from './sound-kit'

const KEY = 'landing-sound'
/** O mesmo som repetido antes disso só embolaria. */
const GAP = 0.05
/** Nenhum efeito passa disso, em segundos. */
const LONGEST = 3

type State = 'on' | 'off' | 'waiting'

let audio: AudioContext | null = null
let volume: GainNode | null = null
let noise: AudioBuffer | null = null
let muted: boolean | null = null
let refused = false
const last = new Map<SoundName, number>()
/** Efeitos da página, e o que mais deve parar ao silenciar. */
const effects = new Set<() => void>()
const others = new Set<() => void>()
const listeners = new Set<() => void>()
const announce = () => listeners.forEach((listener) => listener())

export function isMuted() {
  if (muted === null)
    try {
      muted = localStorage.getItem(KEY) === 'off'
    } catch {
      muted = false
    }
  return muted
}

/** O navegador só libera som depois de um toque, clique ou tecla. */
function unlock() {
  if (isMuted() || refused || audio?.state === 'running') return
  if (!audio) {
    if (!window.AudioContext) {
      refused = true
      return
    }
    audio = new AudioContext()
    volume = audio.createGain()
    volume.gain.value = 1.1
    const limiter = audio.createDynamicsCompressor()
    limiter.threshold.value = -12
    limiter.ratio.value = 6
    volume.connect(limiter).connect(audio.destination)
    noise = createNoise(audio)
    audio.addEventListener('statechange', announce)
  }
  audio.resume().catch(() => {})
}

function setMuted(off: boolean) {
  muted = off
  try {
    localStorage.setItem(KEY, off ? 'off' : 'on')
  } catch {
    // sem armazenamento, a escolha vale até recarregar
  }
  if (off) {
    hush()
    audio?.suspend().catch(() => {})
  } else unlock()
  announce()
}

/** Corta o que está tocando ou agendado: ao religar, nada sai atrasado. */
function hush() {
  for (const group of [effects, others]) {
    group.forEach((stop) => stop())
    group.clear()
  }
}

/** Avisa quando a pessoa silenciar a página. Devolve como desistir do aviso. */
export function whenMuted(stop: () => void) {
  others.add(stop)
  return () => {
    others.delete(stop)
  }
}

/**
 * Toca um efeito, daqui a `delay` segundos, e devolve como interrompê-lo.
 * Mudo, não faz nada.
 */
export function playSound(name: SoundName, delay = 0) {
  if (isMuted() || !audio || !volume || !noise) return
  // parado e fora de um clique, o som ficaria guardado e sairia atrasado
  if (audio.state !== 'running' && !navigator.userActivation?.isActive) return
  const at = audio.currentTime + 0.005 + delay
  if (Math.abs(at - (last.get(name) ?? -1)) < GAP) return
  last.set(name, at)
  const voice = audio.createGain()
  voice.connect(volume)
  createKit(audio, voice, noise)[name](at)
  const stop = () => {
    clearTimeout(timer)
    effects.delete(stop)
    voice.disconnect()
  }
  const timer = setTimeout(stop, (delay + LONGEST) * 1000)
  effects.add(stop)
  return stop
}

const read = (): State =>
  isMuted() ? 'off' : audio?.state === 'running' ? 'on' : 'waiting'
const readOnServer = (): State => 'waiting'
function subscribe(listener: () => void) {
  if (!listeners.size)
    for (const name of ['pointerdown', 'pointerup', 'keydown'] as const)
      addEventListener(name, unlock, { capture: true, passive: true })
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size) return
    for (const name of ['pointerdown', 'pointerup', 'keydown'] as const)
      removeEventListener(name, unlock, { capture: true })
    // saiu da página: nada mais deve tocar
    effects.forEach((stop) => stop())
    audio?.suspend().catch(() => {})
  }
}

/** `waiting` é ligado, mas à espera do primeiro toque na página. */
export function useSound() {
  const state = useSyncExternalStore(subscribe, read, readOnServer)
  return {
    state,
    toggle: () => setMuted(state !== 'off'),
    /** Liga, e serve de primeiro toque. */
    enable: () => setMuted(false),
  }
}
