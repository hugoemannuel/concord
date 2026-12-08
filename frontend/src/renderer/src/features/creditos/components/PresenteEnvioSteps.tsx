import Button from '../../../shared/ui/Button'
import type { PickedFriend } from '../lib/presente'
import { giftSentText } from '../lib/presente'
import { confirmText } from '../lib/transferir'

interface ConfirmProps {
  friend: PickedFriend
  amountCents: number
  message: string
  busy: boolean
  error: string | null
  onBack(): void
  onSend(): void
}

/** "Enviar 10 pontos para Bia? Não dá para desfazer.", com a mensagem e o erro. */
export function ConfirmStep(p: ConfirmProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <p className="break-words text-ds-md font-semibold text-strong">
        {confirmText(p.amountCents, p.friend.name)}
      </p>
      {p.message && (
        <p className="break-words rounded-lg bg-fg/5 px-4 py-3 text-ds-sm text-normal">
          {p.message}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          variant="ghost"
          size="lg"
          className="w-full sm:w-auto"
          disabled={p.busy}
          onClick={p.onBack}
        >
          Voltar
        </Button>
        <Button size="lg" className="w-full sm:w-auto" loading={p.busy} onClick={p.onSend}>
          Enviar
        </Button>
      </div>
      {p.error && (
        <p role="alert" className="text-center text-ds-sm text-danger">
          {p.error}
        </p>
      )}
    </div>
  )
}

/** "Presente enviado para Bia." e Fechar. */
export function DoneStep({ name, onClose }: { name: string; onClose(): void }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <p aria-live="polite" className="break-words text-ds-md font-semibold text-strong">
        {giftSentText(name)}
      </p>
      <Button size="lg" className="w-full" onClick={onClose}>
        Fechar
      </Button>
    </div>
  )
}
