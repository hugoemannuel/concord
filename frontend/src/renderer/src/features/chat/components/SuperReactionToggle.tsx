import { SparkleIcon } from '../../../shared/ui/icons'

/** Liga e desliga a super reação no seletor: ligado, o emoji escolhido vai com a animação. */
function SuperReactionToggle({
  on,
  onChange
}: {
  on: boolean
  onChange: (on: boolean) => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label="Super reação"
      title="Super reação: o emoji estoura na tela de quem está vendo"
      onClick={() => onChange(!on)}
      className={`focus-ring inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2 text-ds-xs font-semibold transition-colors max-md:h-10 ${
        on
          ? 'super-reaction-on border-brand bg-brand/20 text-strong'
          : 'border-subtle text-muted hover:bg-fg/10 hover:text-strong'
      }`}
    >
      <SparkleIcon size={16} />
      Super
    </button>
  )
}

export default SuperReactionToggle
