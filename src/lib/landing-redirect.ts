/**
 * Para onde vai quem abre uma página do app sem estar na conta: a página
 * pública, que guarda o endereço para depois do login. Devolve null para o que
 * não é visita a uma página (API e server actions) e para a autorização de
 * outros apps, que segue direto para o login.
 */
export function landingRedirect(method: string, url: URL) {
  if (method !== 'GET' && method !== 'HEAD') return null
  if (/^\/(api|trpc|oauth)(\/|$)/.test(url.pathname)) return null
  const landing = new URL('/', url)
  const search = new URLSearchParams(url.search)
  search.delete('_rsc') // interno do Next
  const query = search.toString()
  landing.searchParams.set(
    'redirect_url',
    url.pathname + (query ? `?${query}` : ''),
  )
  // os planos aparecem na própria página pública
  if (url.pathname === '/planos') landing.hash = 'precos'
  return landing
}
