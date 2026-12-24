/** Onde fica o último lançamento que a pessoa viu: navegador ou banco. */
export type SeenRelease = {
  read: () => string | null | Promise<string | null>
  write: (releaseId: string) => void | Promise<void>
}

const SEEN_KEY = '@monny-changelog-seen'
const SHOWN_KEY = '@monny-changelog-shown'

export const seenInBrowser: SeenRelease = {
  read: () => localStorage.getItem(SEEN_KEY),
  write: (releaseId) => localStorage.setItem(SEEN_KEY, releaseId),
}

/** Se o Monny já voou nesta aba: sem clique, ele só volta na próxima visita. */
export function shownInTab(releaseId: string) {
  try {
    return sessionStorage.getItem(SHOWN_KEY) === releaseId
  } catch {
    return false
  }
}

export function markShownInTab(releaseId: string) {
  try {
    sessionStorage.setItem(SHOWN_KEY, releaseId)
  } catch {
    // navegação privada sem storage: pode voar de novo ao recarregar
  }
}
