import BadgeIcon from '../../levels/components/BadgeIcon'

/** Pódio decorativo do Coração da Salinha: 2º, 1º (maior) e 3º, com as medalhas. */
function CoracaoPodium({ big, small }: { big: number; small: number }): React.JSX.Element {
  return (
    <div aria-hidden="true" className="flex items-end justify-center gap-3.5">
      <BadgeIcon category="coracao" tier={1} size={small} value={2} className="opacity-90" />
      <BadgeIcon category="coracao" tier={1} size={big} rarity="mitico" value={1} />
      <BadgeIcon category="coracao" tier={1} size={small} value={3} className="opacity-90" />
    </div>
  )
}

/** Faixa escura do topo (anúncio e janela de apoio): o pódio e o selo dourado. */
export function CoracaoHero({ label, corner }: { label: string; corner?: React.ReactNode }): React.JSX.Element {
  return (
    <div className="relative flex flex-col items-center gap-3 border-b border-subtle bg-surface px-4 pb-5 pt-12">
      {corner && <div className="absolute left-4 top-4 flex gap-2">{corner}</div>}
      <CoracaoPodium big={96} small={64} />
      <span className="rounded-full bg-warning px-2.5 py-0.5 text-ds-xs font-bold uppercase tracking-wide text-black">
        {label}
      </span>
    </div>
  )
}

export default CoracaoPodium
