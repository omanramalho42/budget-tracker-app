import type { QueryClient } from '@tanstack/react-query'

/**
 * Tira um parâmetro do endereço. Mudar o endereço faz o Next descartar as
 * server actions que esperam na fila, e a tela ficaria sem os dados: por isso
 * só muda quando não há mais nada carregando.
 */
export function dropParam(client: QueryClient, name: string, value: string) {
  let quiet = 0
  const timer = window.setInterval(() => {
    const url = new URL(window.location.href)
    // a pessoa já foi para outra tela
    if (url.searchParams.get(name) !== value)
      return window.clearInterval(timer)
    quiet = client.isFetching() || client.isMutating() ? 0 : quiet + 1
    if (quiet < 3) return
    window.clearInterval(timer)
    url.searchParams.delete(name)
    // null: com o estado do Next, o roteador poria o endereço antigo de volta
    window.history.replaceState(null, '', url)
  }, 250)
}
