import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { Input } from '../../../shared/ui/Input'
import { SelectField } from '../../../shared/ui/SelectField'
import type { RiotAccountView } from '../../riot/api/riot'
import { DEFAULT_PLATFORM, platformLabel } from '../../riot/lib/riot'
import { useRiotStore } from '../store/contasDeJogo'
import { ContaPanel } from './ContaPanel'

/** Texto que a Riot exige em produto que usa a API dela. */
export const RIOT_NOTICE =
  'A Salinha não é endossada pela Riot Games e não reflete as opiniões da Riot Games nem de ninguém oficialmente envolvido na produção ou no gerenciamento das propriedades da Riot Games. Riot Games e todas as propriedades associadas são marcas comerciais ou marcas registradas da Riot Games, Inc.'

const ABOUT = ['Informe seu Riot ID para o resultado dos palpites sair sozinho no League of Legends.']

/** Riot ID, região e o aviso legal da Riot. */
export function RiotContaPanel({ view }: { view: RiotAccountView }) {
  const { busy, error, save, unlink } = useRiotStore()
  const [riotId, setRiotId] = useState(view.riot_id)
  const [platform, setPlatform] = useState(view.platform || DEFAULT_PLATFORM)
  return (
    <>
      <ContaPanel
        title="League of Legends"
        about={ABOUT}
        linked={view.linked ? { name: view.riot_id, detail: `(${platformLabel(view.platform)})` } : null}
        busy={busy}
        onSave={() => void save(riotId, platform)}
        onUnlink={() => void unlink()}
      >
        <Input label="Riot ID (nome#tag)" value={riotId} onChangeText={setRiotId} autoCapitalize="none" autoCorrect={false} error={error} />
        <SelectField label="Região" options={view.platforms.map((p) => ({ value: p, label: platformLabel(p) }))} value={platform} onChange={setPlatform} />
      </ContaPanel>
      <Text style={styles.notice}>{RIOT_NOTICE}</Text>
    </>
  )
}

const styles = StyleSheet.create({
  notice: { color: colors.textFaint, fontSize: fontSize.xs }
})
