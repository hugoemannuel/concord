import { useState } from 'react'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import { useAccountSearch } from '../../hooks/envios/useAccountSearch'
import { useComunicadoDraft } from '../../hooks/envios/useComunicadoDraft'
import { useComunicadoOverview } from '../../hooks/envios/useComunicadoOverview'
import { useComunicadoSend } from '../../hooks/envios/useComunicadoSend'
import { retryInput } from '../../lib/envios/comunicado'
import { comunicadoTabView, confirmedInput, type PendingSend } from '../../lib/envios/comunicadoTab'
import ComunicadoComposer from './ComunicadoComposer'
import ComunicadoConfirmations from './ComunicadoConfirmations'
import ComunicadoHistory from './ComunicadoHistory'
import SendStatus from './SendStatus'

/**
 * Aba Comunicados do painel do time (ADR 0098): DM do Salinha Bot a todas as
 * contas ou a algumas, sempre depois de mandar só para si.
 */
function ComunicadosTab(): React.JSX.Element {
  const overview = useComunicadoOverview()
  const draft = useComunicadoDraft()
  const search = useAccountSearch()
  const sender = useComunicadoSend(draft.markTested, overview)
  const [pending, setPending] = useState<PendingSend | null>(null)
  const view = comunicadoTabView(overview.overview, overview.progress, sender, pending)
  const { accounts } = view

  const confirm = (kind: PendingSend): void => {
    setPending(null)
    void sender.send(confirmedInput(kind, sender.repeat, draft.draft, accounts))
  }
  const cancel = (): void => {
    setPending(null)
    sender.dismissRepeat()
  }

  return (
    <div className="flex w-full flex-col gap-8">
      <p className="text-ds-sm text-secondary">
        Mensagem na DM de cada conta, em nome do Salinha Bot: chega com notificação e fica na conversa. Para um cartão
        em destaque dentro do app, use a aba Avisos.
      </p>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <section className="flex min-w-0 flex-col gap-4">
          <SectionHeader as="h2">Novo comunicado</SectionHeader>
          <ComunicadoComposer
            draft={draft}
            search={search}
            accounts={accounts}
            busy={sender.busy}
            sendingElsewhere={view.sendingElsewhere}
            onTest={() => void sender.test(draft.draft.text)}
            onSend={() => setPending(draft.draft.audience)}
          />
        </section>
        <section className="flex min-w-0 flex-col gap-4">
          <SectionHeader as="h2">Andamento</SectionHeader>
          <SendStatus
            progress={overview.progress}
            busy={sender.busy === 'send'}
            last={sender.last}
            onRetry={(last) => void sender.send(retryInput(last.input.text, last.result.failed))}
          />
        </section>
      </div>
      <section className="flex flex-col gap-4">
        <SectionHeader as="h2">Enviados</SectionHeader>
        <ComunicadoHistory list={view.history} sendingId={view.sendingId} />
      </section>
      <ComunicadoConfirmations
        pending={view.pending}
        draft={draft.draft}
        accounts={accounts ?? 0}
        onConfirm={confirm}
        onCancel={cancel}
      />
    </div>
  )
}

export default ComunicadosTab
