import type { PickedFriend } from '../lib/transferir'
import AmigoPicker from './AmigoPicker'
import { Chip } from './RecargaValorStep'

interface Props {
  gift: boolean
  giftTo: PickedFriend | null
  onChoose(gift: boolean): void
  onPick(friend: PickedFriend | null): void
}

/** Antes do pagamento: "Para mim" ou "Para um amigo" (com o seletor de amigo). */
function RecargaDestino({ gift, giftTo, onChoose, onPick }: Props): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Para quem" className="grid grid-cols-2 gap-2">
        <Chip pressed={!gift} onClick={() => onChoose(false)}>
          Para mim
        </Chip>
        <Chip pressed={gift} onClick={() => onChoose(true)}>
          Para um amigo
        </Chip>
      </div>
      {gift && <AmigoPicker selected={giftTo} onPick={onPick} />}
    </div>
  )
}

export default RecargaDestino
