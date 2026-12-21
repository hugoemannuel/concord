import { useEffect, useState } from 'react'
import Button from '../../../shared/ui/Button'
import { errorMessage } from '../../../shared/lib/errorMessage'
import { showToast } from '../../../shared/store/toastStore'
import type { AgeGateState } from '../api/ageGate'
import { gateReason } from '../lib/ageGate'
import { useAgeGateStore } from '../store/ageGateStore'

function statusText(state: AgeGateState | null): string {
  if (!state) return 'Não foi possível carregar.'
  if (state.status === 'confirmed') {
    return 'Você confirmou que tem 18 anos ou mais. Desfeito, os canais 18+ voltam a pedir a confirmação, e você sai da voz se estiver em um deles.'
  }
  if (state.status === 'none') return 'Você ainda não confirmou. O aviso aparece quando você abre um canal 18+.'
  return gateReason(state)
}

/** A opção (sem dados: recebe tudo por props). */
export function AgeGateSettingsView({
  state,
  saving,
  onUndo
}: {
  state: AgeGateState | null
  saving: boolean
  onUndo: () => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <span className="min-w-0">
        <span className="block text-ds-md font-medium text-strong">Confirmação de idade</span>
        <span className="block text-ds-sm text-muted">{statusText(state)}</span>
      </span>
      {state?.status === 'confirmed' && (
        <Button variant="secondary" loading={saving} onClick={onUndo} className="shrink-0 self-start sm:self-auto">
          Desfazer
        </Button>
      )}
    </div>
  )
}

/** "Canais 18+" em Configurações › Privacidade e segurança. */
function AgeGateSettings(): React.JSX.Element {
  const state = useAgeGateStore((s) => s.state)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void useAgeGateStore.getState().load()
  }, [])

  const undo = async (): Promise<void> => {
    setSaving(true)
    try {
      await useAgeGateStore.getState().undo()
      showToast.success('Confirmação desfeita.')
    } catch (err) {
      showToast.error(errorMessage(err, 'Não foi possível salvar.'))
    } finally {
      setSaving(false)
    }
  }

  return <AgeGateSettingsView state={state} saving={saving} onUndo={() => void undo()} />
}

export default AgeGateSettings
