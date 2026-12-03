import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import { LockIcon, TrophyIcon, XIcon } from '../../../shared/ui/icons'
import type { Palpite, PalpiteOption } from '../api/palpites'
import { optionLabel } from '../lib/palpites'

interface Props {
  palpite: Palpite
  /** Quem abriu ou quem transmite: trava e marca o resultado. Quem só modera, só cancela. */
  controls: boolean
  /** Pode cancelar (ver canCancel: no LoL com a partida achada, só quem modera). */
  cancel: boolean
  busy: boolean
  onLock: () => void
  onResolve: (winner: PalpiteOption) => void
  onCancel: () => void
}

/**
 * Para quem abriu ou quem transmite: travar, marcar resultado (só no manual;
 * o LoL resolve sozinho) e cancelar. Quem modera a call só cancela. Marcar
 * resultado pergunta qual deu. Sem nada para fazer, não aparece.
 */
function PalpiteManageBar({
  palpite,
  controls,
  cancel,
  busy,
  onLock,
  onResolve,
  onCancel
}: Props): React.JSX.Element | null {
  const [choosing, setChoosing] = useState(false)
  const lock = controls && palpite.status === 'open'
  const resolve = controls && palpite.mode === 'manual'

  if (choosing) {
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
          <Button size="sm" variant="ghost" onClick={() => setChoosing(false)}>
            Voltar
          </Button>
        </div>
      </div>
    )
  }

  if (!lock && !resolve && !cancel) return null
  return (
    <div className="flex flex-wrap gap-2">
      {lock && (
        <Button size="sm" variant="secondary" icon={LockIcon} disabled={busy} onClick={onLock}>
          Travar
        </Button>
      )}
      {resolve && (
        <Button
          size="sm"
          variant="secondary"
          icon={TrophyIcon}
          disabled={busy}
          onClick={() => setChoosing(true)}
        >
          Marcar resultado
        </Button>
      )}
      {cancel && (
        <Button size="sm" variant="ghost" icon={XIcon} disabled={busy} onClick={onCancel}>
          Cancelar
        </Button>
      )}
    </div>
  )
}

export default PalpiteManageBar
