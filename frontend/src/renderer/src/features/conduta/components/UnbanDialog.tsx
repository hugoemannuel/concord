import { useState } from 'react'
import Modal from '../../../shared/ui/Modal'
import Button from '../../../shared/ui/Button'

/**
 * Desbanir quem tem registro de má conduta deste servidor: desbanir não apaga o
 * registro sozinho, então pergunta se quer retirar também.
 */
function UnbanDialog({
  name,
  onConfirm,
  onClose
}: {
  /** null = fechado. */
  name: string | null
  onConfirm: (withdraw: boolean) => Promise<void>
  onClose: () => void
}): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const confirm = (withdraw: boolean) => async (): Promise<void> => {
    setBusy(true)
    try {
      await onConfirm(withdraw)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open={name !== null} title={`Desbanir ${name ?? ''}`} onClose={busy ? undefined : onClose}>
      <p className="text-ds-sm leading-relaxed text-secondary">
        <b className="text-strong">{name}</b> tem um registro de má conduta feito por este servidor. Desbanir não apaga o
        registro: ele continua aparecendo para a moderação de outros servidores quando a pessoa pedir para entrar.
      </p>
      <p className="mt-3 text-ds-sm text-secondary">Quer retirar o registro também?</p>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onClose} disabled={busy}>
          Cancelar
        </Button>
        <Button variant="secondary" onClick={() => void confirm(false)()} disabled={busy}>
          Só desbanir
        </Button>
        <Button variant="danger" onClick={() => void confirm(true)()} disabled={busy}>
          Desbanir e retirar
        </Button>
      </div>
    </Modal>
  )
}

export default UnbanDialog
