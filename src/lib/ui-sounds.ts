type UiSound = 'money-in' | 'money-out' | 'ai-reply' | 'scan-complete'

export function playUiSound(sound: UiSound) {
  if (typeof window === 'undefined' || document.visibilityState !== 'visible') return
  const audio = new Audio(`/sounds/${sound}.wav`)
  audio.volume = sound === 'ai-reply' || sound === 'scan-complete' ? 0.32 : 0.45
  void audio.play().catch(() => {
    // Browsers may block playback until the user interacts with the page.
  })
}
