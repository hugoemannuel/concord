import { GLOSSARY, type Term } from '../../lib/glossary'
import HoverCard from '../../../../shared/ui/HoverCard'
import { InfoIcon } from '../../../../shared/ui/icons'

/** O "i" ao lado de um termo: a explicação abre ao passar, focar ou tocar. */
export function HelpTip({ term, about }: { term: Term; about: string }): React.JSX.Element {
  const text = GLOSSARY[term]
  return (
    <HoverCard
      label={about}
      summary={text}
      side="bottom"
      className="inline-flex"
      card={<p className="text-ds-sm font-normal text-normal">{text}</p>}
    >
      {({ describedBy, open, toggle }) => (
        <button
          type="button"
          aria-label={`O que é: ${about}`}
          aria-describedby={describedBy}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={toggle}
          className="focus-ring inline-flex size-6 shrink-0 cursor-help items-center justify-center rounded-full text-muted hover:text-strong"
        >
          <InfoIcon size={12} />
        </button>
      )}
    </HoverCard>
  )
}
