/** O mesmo estado visual da transição da landing, também no carregamento de rotas. */
export function ScreenLoading() {
  return (
    <div
      role="status"
      aria-label="Carregando página"
      className="fixed inset-0 z-[2147481999] grid place-items-center bg-[#101116] text-white"
    >
      <div className="grid justify-items-center gap-6">
        <div className="relative size-36 overflow-hidden rounded-full bg-[radial-gradient(circle_at_32%_26%,#ffb869,#ff8a2b_52%,#f56a0a)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/monny/rosto.webp"
            alt=""
            className="size-30 absolute inset-3 object-contain motion-safe:animate-pulse"
          />
        </div>
        <p className="text-lg font-semibold">Budget Tracker</p>
        <span className="h-1.5 w-40 overflow-hidden rounded-full bg-white/15">
          <i className="block h-full w-1/2 animate-pulse rounded-full bg-[#ff8a2b]" />
        </span>
      </div>
    </div>
  )
}
