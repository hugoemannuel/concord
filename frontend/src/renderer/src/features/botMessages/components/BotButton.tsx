import Button from '../../../shared/ui/Button'
import { ExternalLinkIcon } from '../../../shared/ui/icons'
import type { ButtonView, LinkView } from '../lib/componentView'
import ComponentEmojiMark from './ComponentEmojiMark'

const VARIANT = { 1: 'primary', 2: 'secondary', 3: 'success', 4: 'danger' } as const

/** 40 px no toque, 32 com mouse; rótulo comprido quebra em vez de estourar a tela. */
const SHAPE = 'max-w-full py-1 text-ds-sm break-words max-md:min-h-10 pointer-coarse:min-h-10'

/** Botão de bot (estilos 1 a 4). Esperando a resposta, mostra a rodinha e trava o clique. */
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
      size="sm"
      variant={VARIANT[view.style]}
      loading={waiting}
      disabled={view.disabled}
      onClick={onPress}
      className={SHAPE}
    >
      {!waiting && <ComponentEmojiMark emoji={view.emoji} />}
      <span className="min-w-0">{view.label}</span>
    </Button>
  )
}

/** Botão de link (estilo 5): abre no navegador, sem passar pelo bot. */
export function BotLink({ view }: { view: LinkView }): React.JSX.Element {
  const content = (
    <>
      <ComponentEmojiMark emoji={view.emoji} />
      <span className="min-w-0">{view.label}</span>
      <ExternalLinkIcon size={16} className="shrink-0" />
    </>
  )
  if (view.disabled || !view.href) {
    return (
      <Button type="button" size="sm" variant="secondary" disabled className={SHAPE}>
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
      className={`focus-ring inline-flex min-h-8 items-center justify-center gap-2 rounded-md bg-fg/10 px-3 font-medium text-strong transition-colors hover:bg-fg/15 ${SHAPE}`}
    >
      {content}
    </a>
  )
}
