import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import { LockIcon, TrophyIcon, XIcon } from '../../../shared/ui/icons'
import type { Palpite, PalpiteOption } from '../api/palpites'
import { optionLabel } from '../lib/palpites'

interface Props {
  palpite: Palpite
  busy: boolean
  onLock: () => void
  onResolve: (winner: PalpiteOption) => void
  onCancel: () => void
}

/**
 * Para quem abriu ou quem transmite: travar, marcar resultado (só no manual;
 * o LoL resolve sozinho) e cancelar. Marcar resultado pergunta qual deu.
 */
function PalpiteManageBar({
  palpite,
  busy,
  onLock,
  onResolve,
  onCancel
}: Props): React.JSX.Element {
  const [choosing, setChoosing] = useState(false)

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

  return (
    <div className="flex flex-wrap gap-2">
      {palpite.status === 'open' && (
        <Button size="sm" variant="secondary" icon={LockIcon} disabled={busy} onClick={onLock}>
          Travar
        </Button>
      )}
      {palpite.mode === 'manual' && (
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
      <Button size="sm" variant="ghost" icon={XIcon} disabled={busy} onClick={onCancel}>
        Cancelar
      </Button>
    </div>
  )
}

export default PalpiteManageBar
