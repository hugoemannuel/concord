import { useState } from 'react'
import SectionHeader from '../../../shared/ui/SectionHeader'
import AvisoConfirmations, { type PendingAction } from './AvisoConfirmations'
import AvisoCard from './AvisoCard'
import AvisoForm from './AvisoForm'
import AvisoHistory from './AvisoHistory'
import AvisoTargetPicker from './AvisoTargetPicker'
import { avisoBadgeLabel } from '../lib/avisos'
import { useAvisosAdmin } from '../hooks/useAvisosAdmin'
import { useImagePreview } from '../hooks/useImagePreview'

const noop = (): void => {}

/**
 * Enviar, ver a prévia e encerrar avisos (ADR 0093), sem a moldura da página:
 * mora na aba Avisos do painel do time (/melhorias/avisos leva para lá).
 */
function AvisosAdmin(): React.JSX.Element {
  const admin = useAvisosAdmin()
  const { draft } = admin
  const imageSrc = useImagePreview(admin.image)
  const [pending, setPending] = useState<PendingAction | null>(null)
  const previewBadge = avisoBadgeLabel({
    target_type: draft.target.type,
    target_label: draft.target.type === 'todos' ? '' : draft.target.label
  })

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <section className="flex min-w-0 flex-col gap-4">
          <SectionHeader as="h2">Novo aviso</SectionHeader>
          <AvisoForm
            draft={draft}
            onChange={admin.change}
            targetSlot={
              <AvisoTargetPicker target={draft.target} onChange={(target) => admin.change({ target })} />
            }
            image={admin.image}
            onPickImage={admin.pickImage}
            problem={admin.problem}
            sending={admin.sending}
            onSubmit={() => setPending({ kind: 'send', title: draft.title.trim(), target: draft.target })}
          />
        </section>
        <section className="flex min-w-0 flex-col gap-4">
          <SectionHeader as="h2">Prévia</SectionHeader>
          {/* Só para ver: os botões da prévia não recebem clique nem foco. */}
          <div inert className="w-full max-w-md rounded-xl border border-subtle bg-modal p-6">
            <AvisoCard
              badge={previewBadge}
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
      <AvisoConfirmations
        pending={pending}
        onDismiss={() => setPending(null)}
        onSend={() => void admin.send()}
        onEnd={(a) => void admin.end(a)}
      />
    </div>
  )
}

export default AvisosAdmin
