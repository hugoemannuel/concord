import type { MatchKind } from '../api/salinhas'

const KINDS: { id: MatchKind; title: string; desc: string }[] = [
  { id: 'vagas', title: 'Completar o time', desc: 'Abro vagas e cada jogador aceita a sua.' },
  { id: 'duelo', title: 'Lançar um desafio', desc: 'Outro servidor aceita e joga contra o nosso.' }
]

/** Vagas ou duelo, como dois cartões de escolha. */
function KindPicker({ value, onChange }: { value: MatchKind; onChange: (kind: MatchKind) => void }): React.JSX.Element {
  return (
    <div role="group" aria-label="O que você quer?" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {KINDS.map((k) => {
        const on = value === k.id
        return (
          <button
            key={k.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(k.id)}
            className={`focus-ring flex min-h-20 cursor-pointer flex-col gap-1 rounded-lg border-2 p-3 text-left transition-colors ${
              on ? 'border-[var(--text-strong)] bg-fg/10' : 'border-subtle bg-primary hover:border-normal'
            }`}
          >
            <span className="text-ds-sm font-bold text-strong">{k.title}</span>
            <span className="text-ds-xs text-secondary">{k.desc}</span>
          </button>
        )
      })}
    </div>
  )
}

export default KindPicker
