import Button from '../../../shared/ui/Button'
import Spinner from '../../../shared/ui/Spinner'
import { ExternalLinkIcon } from '../../../shared/ui/icons'
import { emojiName, type ButtonView, type LinkView } from '../lib/componentView'
import ComponentEmojiMark from './ComponentEmojiMark'

const VARIANT = { 1: 'primary', 2: 'secondary', 3: 'success', 4: 'danger' } as const

/** 40 px no toque, 32 com mouse; rótulo comprido quebra em vez de estourar a tela. */
const SHAPE = 'max-w-full py-1 break-words sm:pointer-fine:min-h-8'

/**
 * Botão de bot (estilos 1 a 4). Esperando a resposta, mostra a rodinha; não vira
 * `disabled` porque o foco do teclado se perderia (o store ignora o segundo clique).
 */
export function BotButton({
  view,
  waiting,
  onPress
}: {
  view: ButtonView
  waiting: boolean
  onPress: () => void
}): React.JSX.Element {
  return (
    <Button
      type="button"
      variant={VARIANT[view.style]}
      aria-disabled={waiting || undefined}
      disabled={view.disabled}
      aria-label={emojiName(view)}
      onClick={onPress}
      className={`${SHAPE} aria-disabled:cursor-progress aria-disabled:opacity-50`}
    >
      {waiting ? <Spinner /> : <ComponentEmojiMark emoji={view.emoji} />}
      {view.label && <span className="min-w-0">{view.label}</span>}
      {waiting && <span className="sr-only">Esperando o bot…</span>}
    </Button>
  )
}

/** Botão de link (estilo 5): abre no navegador, sem passar pelo bot. */
export function BotLink({ view }: { view: LinkView }): React.JSX.Element {
  const content = (
    <>
      <ComponentEmojiMark emoji={view.emoji} />
      {view.label && <span className="min-w-0">{view.label}</span>}
      <ExternalLinkIcon size={16} className="shrink-0" />
    </>
  )
  if (view.disabled || !view.href) {
    return (
      <Button type="button" variant="secondary" disabled className={SHAPE}>
        {content}
      </Button>
    )
  }
  return (
    <a
      href={view.href}
      target="_blank"
      rel="noopener noreferrer"
      title={new URL(view.href).host}
      aria-label={emojiName(view)}
      className={`focus-ring inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-fg/10 px-4 text-ds-sm font-medium text-strong transition-colors hover:bg-fg/15 ${SHAPE}`}
    >
      {content}
    </a>
  )
}
