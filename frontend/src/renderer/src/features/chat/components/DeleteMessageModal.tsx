import ConfirmModal from '../../friends/components/ConfirmModal'

/** Pergunta antes de excluir pelo "Mais" (o mesmo texto do app Android). Com o Shift apertado, não aparece. */
function DeleteMessageModal({
  onConfirm,
  onClose
}: {
  onConfirm: () => void
  onClose: () => void
}): React.JSX.Element {
  return (
    <ConfirmModal open title="Excluir mensagem" confirmLabel="Excluir" onConfirm={onConfirm} onClose={onClose}>
      Tem certeza que quer excluir esta mensagem? Isso não pode ser desfeito.
    </ConfirmModal>
  )
}

export default DeleteMessageModal
