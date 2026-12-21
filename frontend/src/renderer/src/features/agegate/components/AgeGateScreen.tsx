import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import Spinner from '../../../shared/ui/Spinner'
import { errorMessage } from '../../../shared/lib/errorMessage'
import { showToast } from '../../../shared/store/toastStore'
import { useServerStore } from '../../servers/store/serverStore'
import { useAgeGateStore } from '../store/ageGateStore'
import { AGE_BADGE, gateReason, leaveRoute, type GateView } from '../lib/ageGate'

const ASK =
  'O conteúdo pode não ser adequado para menores de idade. Ao continuar, você declara que tem 18 anos ou mais. A resposta vale para todos os canais 18+ e dá para desfazer em Configurações, Privacidade e segurança.'

/** O aviso em si (sem dados: recebe tudo por props). */
export function AgeGateNotice({
  view,
  reason,
  busy,
  onBack,
  onConfirm
}: {
  view: Exclude<GateView, 'open' | 'loading'>
  reason: string
  busy: boolean
  onBack: () => void
  onConfirm: () => void
}): React.JSX.Element {
  const canConfirm = view === 'ask'
  return (
    <section aria-labelledby="age-gate-title" className="flex w-full max-w-md flex-col items-center gap-4 text-center">
      <span aria-hidden className="flex size-16 items-center justify-center rounded-full bg-danger/15 text-ds-lg font-bold text-danger">
        {AGE_BADGE}
      </span>
      <h1 id="age-gate-title" className="text-ds-xl font-bold text-balance text-strong">
        Este canal é para maiores de 18 anos
      </h1>
      <p className="text-ds-md text-pretty text-muted">{canConfirm ? ASK : reason}</p>
      <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
        <Button variant="ghost" size="lg" onClick={onBack}>
          Voltar
        </Button>
        {canConfirm && (
          <Button variant="primary" size="lg" loading={busy} onClick={onConfirm}>
            Tenho 18 anos ou mais
          </Button>
        )}
      </div>
    </section>
  )
}

/** Cobre o canal 18+ até a pessoa confirmar a idade (uma vez, guardada no servidor). */
function AgeGateScreen({ serverId, view }: { serverId: string; view: Exclude<GateView, 'open'> }): React.JSX.Element {
  const navigate = useNavigate()
  const state = useAgeGateStore((s) => s.state)
  const [busy, setBusy] = useState(false)

  const confirm = async (): Promise<void> => {
    setBusy(true)
    try {
      await useAgeGateStore.getState().confirm()
    } catch (err) {
      showToast.error(errorMessage(err, 'Não foi possível confirmar. Tente de novo.'))
      // A recusa (menor, data trocada) muda o aviso para o motivo certo.
      void useAgeGateStore.getState().load()
    } finally {
      setBusy(false)
    }
  }
  const back = (): void => void navigate(leaveRoute(serverId, useServerStore.getState().channels))

  return (
    <div className="flex min-w-0 flex-1 items-center justify-center overflow-y-auto p-6">
      {view === 'loading' ? (
        <Spinner className="size-6" />
      ) : (
        <AgeGateNotice view={view} reason={gateReason(state)} busy={busy} onBack={back} onConfirm={() => void confirm()} />
      )}
    </div>
  )
}

export default AgeGateScreen
