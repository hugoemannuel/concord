import { useState } from 'react'
import { Input } from '../../../shared/ui/Input'
import type { DotaAccountView } from '../api/dota'
import { useDotaStore } from '../store/contasDeJogo'
import { ContaPanel } from './ContaPanel'

const ABOUT = [
  'Informe seu Friend ID do Dota (ou o SteamID64) para o resultado dos palpites sair sozinho no Dota 2. O resultado vem da OpenDota alguns minutos depois que a partida acaba.',
  'No Dota 2, ligue “Expor dados públicos de partida” nas configurações do jogo. Sem isso, suas partidas não aparecem e o palpite é cancelado (os pontos voltam).'
]

/** Friend ID ou SteamID64 e o aviso dos dados públicos. */
export function DotaContaPanel({ view }: { view: DotaAccountView }) {
  const { busy, error, save, unlink } = useDotaStore()
  const [id, setId] = useState(view.linked ? String(view.account_id) : '')
  return (
    <ContaPanel title="Dota 2" about={ABOUT} linked={view.linked ? { name: view.name, detail: `(ID ${view.account_id})` } : null} busy={busy} onSave={() => void save(id)} onUnlink={() => void unlink()}>
      <Input label="Friend ID ou SteamID64" value={id} onChangeText={setId} keyboardType="number-pad" autoCorrect={false} error={error} />
    </ContaPanel>
  )
}
