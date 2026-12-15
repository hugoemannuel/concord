import { useState, type ReactNode } from 'react'
import Button from '../../../../shared/ui/Button'
import Input from '../../../../shared/ui/Input'
import Modal from '../../../../shared/ui/Modal'
import { confirmMatches } from '../../lib/envios/comunicado'

interface ConfirmSendModalProps {
  title: string
  confirmLabel: string
  /** Pede para digitar este número antes de liberar (todas as contas). */
  typeToConfirm?: number
  danger?: boolean
  children: ReactNode
  onConfirm(): void
  onCancel(): void
}

/** A confirmação antes de mandar: não dá para apagar a DM de ninguém depois. */
function ConfirmSendModal({
  title,
  confirmLabel,
  typeToConfirm,
  danger = false,
  children,
  onConfirm,
  onCancel
}: ConfirmSendModalProps): React.JSX.Element {
  const [typed, setTyped] = useState('')
  const locked = typeToConfirm !== undefined && !confirmMatches(typed, typeToConfirm)
  return (
    <Modal open title={title} onClose={onCancel}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!locked) onConfirm()
        }}
      >
        <div className="flex flex-col gap-2 break-words text-ds-sm text-secondary">{children}</div>
        {typeToConfirm !== undefined && (
          <Input
            label={`Para confirmar, digite ${typeToConfirm}`}
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
          <Button type="submit" variant={danger ? 'danger' : 'primary'} disabled={locked}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default ConfirmSendModal
