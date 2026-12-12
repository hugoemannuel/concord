import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import SectionHeader from '../../../shared/ui/SectionHeader'
import { EnvelopeIcon } from '../../../shared/ui/icons'
import { HUB_PATH } from '../../improvements/lib/hub'
import AvisoConfirmations, { type PendingAction } from '../components/AvisoConfirmations'
import AvisoCard from '../components/AvisoCard'
import AvisoForm from '../components/AvisoForm'
import AvisoHistory from '../components/AvisoHistory'
import { useAvisosAdmin } from '../hooks/useAvisosAdmin'
import { useImagePreview } from '../hooks/useImagePreview'
import { useAvisosStore } from '../store/avisosStore'

const noop = (): void => {}

export function AvisosAdminView(): React.JSX.Element {
  const admin = useAvisosAdmin()
  const { draft } = admin
  const imageSrc = useImagePreview(admin.image)
  const [pending, setPending] = useState<PendingAction | null>(null)

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-primary text-strong">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-subtle px-4">
        <EnvelopeIcon className="size-6 text-brand" />
        <h1 className="text-ds-md font-bold text-strong">Avisos</h1>
      </header>
      <main className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto flex max-w-5xl flex-col gap-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <section className="flex min-w-0 flex-col gap-4">
              <SectionHeader as="h2">Novo aviso</SectionHeader>
              <AvisoForm
                draft={draft}
                onChange={admin.change}
                image={admin.image}
                onPickImage={admin.pickImage}
                problem={admin.problem}
                sending={admin.sending}
                onSubmit={() => setPending({ kind: 'send', title: draft.title.trim() })}
              />
            </section>
            <section className="flex min-w-0 flex-col gap-4">
              <SectionHeader as="h2">Prévia</SectionHeader>
              {/* Só para ver: os botões da prévia não recebem clique nem foco. */}
              <div inert className="w-full max-w-md rounded-xl border border-subtle bg-modal p-6">
                <AvisoCard
                  title={draft.title || 'Título'}
                  text={draft.text || 'Texto'}
                  imageSrc={imageSrc}
                  buttonLabel={draft.destination && draft.buttonLabel}
                  onClose={noop}
                  onAction={noop}
                />
              </div>
            </section>
          </div>
          <section className="flex flex-col gap-4">
            <SectionHeader as="h2">Enviados</SectionHeader>
            <AvisoHistory list={admin.history} now={new Date()} onEnd={(aviso) => setPending({ kind: 'end', aviso })} />
          </section>
        </div>
      </main>
      <AvisoConfirmations
        pending={pending}
        onDismiss={() => setPending(null)}
        onSend={() => void admin.send()}
        onEnd={(a) => void admin.end(a)}
      />
    </div>
  )
}

/** Tela do time tech para enviar avisos (ADR 0093). Quem não é do time volta para Melhorias. */
function AvisosPage(): React.JSX.Element | null {
  const loaded = useAvisosStore((s) => s.loaded)
  const canManage = useAvisosStore((s) => s.canManage)
  if (!loaded) return null
  return canManage ? <AvisosAdminView /> : <Navigate to={HUB_PATH} replace />
}

export default AvisosPage
