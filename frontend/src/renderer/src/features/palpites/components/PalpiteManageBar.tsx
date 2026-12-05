import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import SectionHeader from '../../../shared/ui/SectionHeader'
import { LockIcon, TrophyIcon, XIcon } from '../../../shared/ui/icons'
import type { Palpite, PalpiteOption } from '../api/palpites'
import { hasManageAction, type ManageActions } from '../lib/gerenciar'
import { optionLabel } from '../lib/palpites'

interface Props {
  palpite: Palpite
  /** O que quem pede pode fazer (ver manageActions). */
  actions: ManageActions
  busy: boolean
  onLock: () => void
  onResolve: (winner: PalpiteOption) => void
  onCancel: () => void
}

/** "Qual opção ganhou?": as duas opções e o voltar. */
export function ChooseWinner({
  palpite,
  busy,
  onResolve,
  onBack
}: {
  palpite: Palpite
  busy: boolean
  onResolve: (winner: PalpiteOption) => void
  onBack: () => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2" role="group" aria-label="Qual opção ganhou?">
      <p className="text-ds-sm font-medium text-strong">Qual opção ganhou?</p>
      <div className="flex flex-wrap gap-2">
        {(['a', 'b'] as const).map((o) => (
          <Button
            key={o}
            size="sm"
            variant="success"
            loading={busy}
            className="min-w-0 flex-1"
            onClick={() => onResolve(o)}
          >
            <span className="truncate">{optionLabel(palpite, o)}</span>
          </Button>
        ))}
        <Button size="sm" variant="ghost" onClick={onBack}>
          Voltar
        </Button>
      </div>
    </div>
  )
}

/**
 * Para quem abriu ou quem transmite: travar, marcar resultado (só no manual;
 * o LoL resolve sozinho) e cancelar. Quem modera a call só cancela. Marcar
 * resultado pergunta qual deu. Fica separado dos palpites, embaixo e mais
 * discreto. Sem nada para fazer, não aparece.
 */
function PalpiteManageBar({
  palpite,
  actions,
  busy,
  onLock,
  onResolve,
  onCancel
}: Props): React.JSX.Element | null {
  const [choosing, setChoosing] = useState(false)

  if (!choosing && !hasManageAction(actions)) return null
  return (
    <section
      aria-label="Gerenciar palpite"
      className="mt-1 flex flex-col gap-2 border-t border-subtle pt-3"
    >
      <SectionHeader as="h4">Gerenciar</SectionHeader>
      {choosing ? (
        <ChooseWinner
          palpite={palpite}
          busy={busy}
          onResolve={onResolve}
          onBack={() => setChoosing(false)}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          {actions.lock && (
            <Button size="sm" variant="ghost" icon={LockIcon} disabled={busy} onClick={onLock}>
              Travar
            </Button>
          )}
          {actions.resolve && (
            <Button
              size="sm"
              variant="ghost"
              icon={TrophyIcon}
              disabled={busy}
              onClick={() => setChoosing(true)}
            >
              Marcar resultado
            </Button>
          )}
          {actions.cancel && (
            <Button size="sm" variant="ghost" icon={XIcon} disabled={busy} onClick={onCancel}>
              {actions.cancelRequest ? 'Pedir cancelamento' : 'Cancelar'}
            </Button>
          )}
        </div>
      )}
    </section>
  )
}

export default PalpiteManageBar
