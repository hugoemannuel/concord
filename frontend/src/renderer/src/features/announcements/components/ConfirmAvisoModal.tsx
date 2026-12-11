import type { ReactNode } from 'react'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'

interface ConfirmProps {
  title: string
  confirmLabel: string
  children: ReactNode
  onConfirm(): void
  onCancel(): void
}

/** Enviar e encerrar valem para todo mundo e não têm volta: confirma antes. */
function ConfirmAvisoModal({ title, confirmLabel, children, onConfirm, onCancel }: ConfirmProps): React.JSX.Element {
  return (
    <Modal open title={title} onClose={onCancel}>
      <div className="flex flex-col gap-4">
        <p className="break-words text-ds-sm text-secondary">{children}</p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
          <Button type="button" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export default ConfirmAvisoModal
