export function authDestination(params: { redirect_url?: string; redirect?: string }) {
  const target = params.redirect_url ?? params.redirect
  if (!target?.startsWith('/') || /[\\\u0000-\u0020]/.test(target)) return '/'
  try {
    const base = new URL('https://budget-tracker.invalid')
    const url = new URL(target, base)
    return url.origin === base.origin ? url.pathname + url.search + url.hash : '/'
  } catch {
    return '/'
  }
}
