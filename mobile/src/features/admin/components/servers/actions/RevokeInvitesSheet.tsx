import { useEditForm } from '../../../hooks/useEditForm'
import type { ServerActionRunner } from '../../../hooks/useServerAction'
import { validateRevokeInvitesForm } from '../../../lib/serverActions'
import { EditSheet, type EditSheetBase } from '../../moderation/EditSheet'

/** Derrubar todos os links e convites pendentes do servidor. */
export function RevokeInvitesSheet({ onRevoke, ...sheet }: EditSheetBase & { onRevoke: ServerActionRunner['revokeInvites'] }) {
  const form = useEditForm(validateRevokeInvitesForm, onRevoke, sheet.onClose)
  return (
    <EditSheet
      {...sheet}
      title="Revogar todos os convites?"
      text="O link atual, os links com validade, o link próprio e os convites pendentes deixam de valer na hora."
      submit="Revogar convites"
      tone="danger"
      form={form}
    />
  )
}
