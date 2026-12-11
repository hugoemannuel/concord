import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'

/** Vai para todo mundo e não dá para desfazer em quem já viu: confirma antes. */
function ConfirmSendModal({
  title,
  sending,
  onConfirm,
  onCancel
}: {
  title: string
  sending: boolean
  onConfirm(): void
  onCancel(): void
}): React.JSX.Element {
  return (
    <Modal open title="Enviar para todo mundo?" onClose={sending ? undefined : onCancel}>
      <div className="flex flex-col gap-4">
        <p className="text-ds-sm text-secondary">
          O aviso <span className="font-semibold text-strong">“{title}”</span> aparece agora para quem está online e, para
          o resto, ao abrir o app. Não dá para editar depois de enviado.
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" disabled={sending} onClick={onCancel}>
            Cancelar
          </Button>
          <Button type="button" loading={sending} onClick={onConfirm}>
            Enviar agora
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export default ConfirmSendModal
