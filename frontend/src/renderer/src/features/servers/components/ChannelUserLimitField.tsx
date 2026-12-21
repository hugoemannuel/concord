import Input from '../../../shared/ui/Input'
import { MAX_USER_LIMIT, parseUserLimit } from '../lib/voiceCapacity'

/** "Limite de pessoas" do canal de voz: 0 = sem limite, até 99. */
function ChannelUserLimitField({
  value,
  onChange
}: {
  value: number
  onChange: (limit: number) => void
}): React.JSX.Element {
  return (
    <div>
      <label className="mb-1 block text-ds-sm font-medium text-muted" htmlFor="channel-user-limit">
        Limite de pessoas
      </label>
      <Input
        id="channel-user-limit"
        name="channel-user-limit"
        type="number"
        inputMode="numeric"
        min={0}
        max={MAX_USER_LIMIT}
        step={1}
        // Vazio em vez de 0: dá para digitar o número sem apagar nada antes.
        value={value || ''}
        placeholder="Sem limite"
        aria-describedby="channel-user-limit-help"
        onChange={(e) => onChange(parseUserLimit(e.target.value))}
      />
      <p id="channel-user-limit-help" className="mt-1 text-ds-sm text-faint">
        De 1 a {MAX_USER_LIMIT}; vazio deixa sem limite. Quem tem Mover membros entra mesmo com o
        canal cheio, e ninguém cai se o limite diminuir.
      </p>
    </div>
  )
}

export default ChannelUserLimitField
