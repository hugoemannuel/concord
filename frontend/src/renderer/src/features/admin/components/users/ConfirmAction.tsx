import Button from '../../../../shared/ui/Button'
import Input from '../../../../shared/ui/Input'
import Modal from '../../../../shared/ui/Modal'
import { ACTION_COPY, MAX_REASON, type UserActionKind } from '../../lib/userActions'

interface ConfirmProps {
  kind: UserActionKind
  /** A conta-alvo é do time: o modal avisa. */
  teamTarget: boolean
  reason: string
  onReason: (reason: string) => void
  pending: boolean
  onConfirm: () => void
  onCancel: () => void
}

/** O conteúdo da confirmação: o efeito, o aviso de conta do time e o motivo da suspensão. */
export function ConfirmActionBody({
  kind,
  teamTarget,
  reason,
  onReason,
  pending,
  onConfirm,
  onCancel
}: ConfirmProps): React.JSX.Element {
  const copy = ACTION_COPY[kind]
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        onConfirm()
      }}
    >
      <p className="text-ds-sm text-normal">{copy.effect}</p>
      {teamTarget && <p className="text-ds-sm font-medium text-warning">Esta conta é do time.</p>}
      {kind === 'suspender' && (
        <Input
          label="Motivo (fica só na auditoria)"
          value={reason}
          maxLength={MAX_REASON}
          onChange={(e) => onReason(e.target.value)}
        />
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          Cancelar
        </Button>
        <Button type="submit" variant={copy.danger ? 'danger' : 'primary'} loading={pending}>
          {copy.confirm}
        </Button>
      </div>
    </form>
  )
}

/**
 * Modal de confirmação de uma ação do painel (null = fechado). Enquanto envia,
 * não fecha: sem X, Esc nem "Cancelar" (senão daria para abrir outra ação junto).
 */
export function ConfirmActionModal(
  props: Omit<ConfirmProps, 'kind'> & { kind: UserActionKind | null }
): React.JSX.Element {
  const { kind, onCancel, pending } = props
  return (
    <Modal
      open={kind !== null}
      title={kind ? ACTION_COPY[kind].title : undefined}
      onClose={pending ? undefined : onCancel}
    >
      {kind && <ConfirmActionBody {...props} kind={kind} />}
    </Modal>
  )
}
