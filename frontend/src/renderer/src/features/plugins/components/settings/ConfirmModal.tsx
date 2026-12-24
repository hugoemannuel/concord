import Button from '../../../../shared/ui/Button'
import Modal from '../../../../shared/ui/Modal'
import { useAction } from '../../hooks/useAction'

/** Confirmação curta antes de algo que não volta. */
export default function ConfirmModal({
  title,
  text,
  confirm,
  onConfirm,
  onClose
}: {
  title: string
  text: string
  confirm: string
  onConfirm: () => Promise<void>
  onClose: () => void
}): React.JSX.Element {
  const { busy, run } = useAction()
  return (
    <Modal open title={title} onClose={onClose}>
      <div className="flex flex-col gap-5">
        <p className="text-ds-sm text-secondary">{text}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            loading={busy}
            onClick={() =>
              run(async () => {
                await onConfirm()
                onClose()
              })
            }
          >
            {confirm}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
