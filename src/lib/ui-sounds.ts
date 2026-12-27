type UiSound = 'money-in' | 'money-out' | 'ai-reply' | 'scan-complete'

const url = (sound: UiSound) => `/sounds/${sound}.wav`

let context: AudioContext | undefined
const ready = new Map<UiSound, AudioBuffer>()

/**
 * Deixa um som pronto para tocar mais tarde. Chame dentro do toque da pessoa:
 * o iPhone bloqueia o som que começa segundos depois, quando a resposta chega.
 */
export function primeUiSound(sound: UiSound) {
  if (typeof window === 'undefined' || !window.AudioContext) return
  try {
    context ??= new AudioContext()
  } catch {
    return
  }
  const audio = context
  if (audio.state !== 'running') void audio.resume().catch(() => {})
  if (ready.has(sound)) return
  void fetch(url(sound))
    .then((response) => {
      if (!response.ok) throw new Error('Som indisponível')
      return response.arrayBuffer()
    })
    .then((bytes) => audio.decodeAudioData(bytes))
    .then((buffer) => ready.set(sound, buffer))
    .catch(() => {
      // sem o som pronto, playUiSound usa o elemento de áudio comum
    })
}

export function playUiSound(sound: UiSound) {
  if (typeof window === 'undefined') return
  // a resposta do Monny avisa também quem foi para outra aba enquanto esperava
  if (sound !== 'ai-reply' && document.visibilityState !== 'visible') return
  const volume =
    sound === 'ai-reply' ? 0.8 : sound === 'scan-complete' ? 0.32 : 0.45

  const buffer = ready.get(sound)
  if (context?.state === 'running' && buffer) {
    const source = context.createBufferSource()
    const gain = context.createGain()
    gain.gain.value = volume
    source.buffer = buffer
    source.connect(gain).connect(context.destination)
    source.start()
    return
  }
  const audio = new Audio(url(sound))
  audio.volume = volume
  void audio.play().catch(() => {
    // Browsers may block playback until the user interacts with the page.
  })
}
