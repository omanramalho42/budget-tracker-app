// O que a pessoa pediu em outra tela, para a conversa fazer ao abrir. Fica fora
// do endereço para que um link não gaste créditos nem abra o microfone.
const KEY = '@monny-handoff'

export type Handoff = { question?: string; voice?: boolean }

export function saveHandoff(handoff: Handoff) {
  sessionStorage.setItem(KEY, JSON.stringify(handoff))
}

export function takeHandoff(): Handoff {
  const saved = sessionStorage.getItem(KEY)
  sessionStorage.removeItem(KEY)
  try {
    return saved ? JSON.parse(saved) : {}
  } catch {
    return {}
  }
}
