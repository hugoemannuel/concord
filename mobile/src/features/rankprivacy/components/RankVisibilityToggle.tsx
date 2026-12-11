import { useEffect, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import { saveVisibility } from '../../serverranking/lib/rankingVisibility'
import { fetchRankVisibility, setRankVisibility } from '../api/rankVisibility'
import { HIDDEN_PERSON_NAME } from '../lib/rankPrivacy'

const HELP = `Desligado, você continua na sua posição, mas aparece como ${HIDDEN_PERSON_NAME}, sem nome nem foto. Vale para todos os ranks, inclusive o da campanha de apoio.`

/** "Aparecer nos ranks" em Configurações › Privacidade (como no desktop). */
export function RankVisibilityToggle() {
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
    setShow(await saveVisibility(before, next, setRankVisibility, (m) => showToast(m, 'error')))
    setSaving(false)
  }

  return <SwitchRow title="Aparecer nos ranks" description={HELP} value={show ?? true} disabled={show === null || saving} onChange={(v) => void change(v)} />
}
