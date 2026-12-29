import { useEditForm } from '../../../hooks/useEditForm'
import type { ServerActionRunner } from '../../../hooks/useServerAction'
import { validateSuspendReason } from '../../../lib/serverActions'
import { EditSheet, type EditSheetBase } from '../../moderation/EditSheet'

/** Suspender o servidor: o motivo é obrigatório, porque os membros o leem. */
export function SuspendServerSheet({ onSuspend, ...sheet }: EditSheetBase & { onSuspend: ServerActionRunner['suspend'] }) {
  const form = useEditForm(validateSuspendReason, onSuspend, sheet.onClose)
  return (
    <EditSheet
      {...sheet}
      title="Suspender servidor?"
      text="Os membros deixam de acessar canais, chat e chamadas na hora, e veem o motivo abaixo ao abrir o servidor. Você pode reativar depois."
      submit="Suspender servidor"
      tone="danger"
      reasonLabel="Motivo (visível para os membros)"
      form={form}
    />
  )
}

/** Tirar a suspensão; não leva motivo. */
export function ReactivateServerSheet({ onReactivate, ...sheet }: EditSheetBase & { onReactivate: ServerActionRunner['reactivate'] }) {
  const form = useEditForm(() => null, onReactivate, sheet.onClose)
  return (
    <EditSheet {...sheet} title="Reativar servidor?" text="Os membros voltam a acessar canais, mensagens e chamadas normalmente." submit="Reativar servidor" reasonLabel={null} form={form} />
  )
}
