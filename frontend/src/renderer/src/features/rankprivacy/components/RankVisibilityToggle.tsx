import { useEffect, useState } from 'react'
import Switch from '../../../shared/ui/Switch'
import { showToast } from '../../../shared/store/toastStore'
import { saveVisibility } from '../../serverranking/lib/rankingVisibility'
import { fetchRankVisibility, setRankVisibility } from '../api/rankVisibility'
import { HIDDEN_PERSON_NAME } from '../lib/rankPrivacy'

const LABEL = 'Aparecer nos ranks'

interface ViewProps {
  /** null enquanto carrega. */
  show: boolean | null
  saving: boolean
  onChange: (show: boolean) => void
}

/** A opção (sem dados: recebe tudo por props). */
export function RankVisibilityView({ show, saving, onChange }: ViewProps): React.JSX.Element {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="min-w-0">
        <span className="block text-ds-md font-medium text-strong">{LABEL}</span>
        <span className="block text-ds-sm text-muted">
          Desligado, você continua na sua posição, mas aparece como {HIDDEN_PERSON_NAME}, sem nome nem foto. Vale para
          todos os ranks, inclusive o da campanha de apoio.
        </span>
      </span>
      <Switch checked={show ?? true} label={LABEL} disabled={show === null || saving} onChange={onChange} />
    </div>
  )
}

/** "Aparecer nos ranks" em Configurações › Privacidade. */
function RankVisibilityToggle(): React.JSX.Element {
  const [show, setShow] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let alive = true
    fetchRankVisibility()
      .then((v) => alive && setShow(v.show))
      .catch((err) => console.error('[rankVisibility] load error:', err))
    return () => {
      alive = false
    }
  }, [])

  const change = async (next: boolean): Promise<void> => {
    const before = show ?? true
    setShow(next)
    setSaving(true)
    setShow(await saveVisibility(before, next, setRankVisibility, showToast.error))
    setSaving(false)
  }

  return <RankVisibilityView show={show} saving={saving} onChange={(v) => void change(v)} />
}

export default RankVisibilityToggle
