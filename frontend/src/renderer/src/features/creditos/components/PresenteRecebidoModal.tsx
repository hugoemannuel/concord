import Avatar from '../../../shared/ui/Avatar'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import type { CreditsEntry } from '../api/creditos'
import { giftLine, giftSender, giftsTitle } from '../lib/presentesRecebidos'
import { usePresentesStore } from '../store/presentesStore'

interface Props {
  gifts: CreditsEntry[]
  onSeeCredits(): void
  onClose(): void
}

/** Um presente: quem enviou (avatar e nome), quanto e a mensagem. */
function GiftItem({ gift }: { gift: CreditsEntry }): React.JSX.Element {
  const sender = giftSender(gift)
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <Avatar
        userId={sender.id ?? undefined}
        name={sender.name}
        avatarUrl={sender.avatarUrl}
        size={40}
        className="shrink-0"
      />
      <span className="min-w-0 flex-1">
        <span className="block break-words text-ds-sm font-medium text-strong">
          {giftLine(gift)}
        </span>
        {gift.message && (
          <span className="mt-0.5 block break-words text-ds-sm text-normal">{gift.message}</span>
        )}
      </span>
    </li>
  )
}

/**
 * "Você ganhou um presente!": um ou vários presentes numa janela só. Fechar
 * (X, Esc, fundo ou "Fechar") marca todos como vistos.
 */
export function PresenteRecebidoDialog({
  gifts,
  onSeeCredits,
  onClose
}: Props): React.JSX.Element | null {
  if (gifts.length === 0) return null
  return (
    <Modal open title={giftsTitle(gifts.length)} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <ul className="max-h-80 divide-y divide-subtle overflow-y-auto rounded-lg bg-fg/5">
          {gifts.map((g) => (
            <GiftItem key={g.id} gift={g} />
          ))}
        </ul>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" size="lg" className="w-full sm:w-auto" onClick={onClose}>
            Fechar
          </Button>
          <Button size="lg" className="w-full sm:w-auto" onClick={onSeeCredits}>
            Ver meus créditos
          </Button>
        </div>
      </div>
    </Modal>
  )
}

/** A janela ligada ao store; aparece em qualquer tela (montada no CreditosGate). */
function PresenteRecebidoModal(): React.JSX.Element | null {
  const gifts = usePresentesStore((s) => s.gifts)
  const { dismiss, seeCredits } = usePresentesStore.getState()
  return (
    <PresenteRecebidoDialog
      gifts={gifts}
      onSeeCredits={seeCredits}
      onClose={() => void dismiss()}
    />
  )
}

export default PresenteRecebidoModal
