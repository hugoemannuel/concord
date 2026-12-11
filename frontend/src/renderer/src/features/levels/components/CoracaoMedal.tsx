/** Medalha dourada com a posição, no canto de baixo da badge (Coração da Salinha). */
function CoracaoMedal({ place, size }: { place: number; size: number }): React.JSX.Element {
  const side = Math.max(12, Math.round(size * 0.42))
  const offset = Math.round(size * 0.06)
  return (
    <span
      aria-hidden="true"
      data-medal={place}
      className="absolute flex items-center justify-center rounded-full border-2 border-surface bg-warning font-extrabold leading-none tracking-tighter text-black"
      style={{ width: side, height: side, right: -offset, bottom: -offset, fontSize: Math.round(side * (place >= 10 ? 0.5 : 0.58)) }}
    >
      {place}
    </span>
  )
}

export default CoracaoMedal
