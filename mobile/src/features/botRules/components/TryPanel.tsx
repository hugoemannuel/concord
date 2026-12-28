import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { tryRule, type BotRule, type TryResult } from '../api/rules'
import type { BotPlace } from '../hooks/useBotPlace'
import { actionLabel, isAnswer } from '../lib/catalog'
import type { Places } from '../lib/places'
import { saveErrorText } from '../lib/problems'
import { PlaceSelect } from './fields/PlaceSelect'

const MARK = {
  ok: { icon: 'checkmark', color: colors.textPositive, text: 'Funcionou.' },
  failed: { icon: 'alert-circle-outline', color: colors.textDanger, text: 'Não deu certo.' },
  skipped: { icon: 'remove', color: colors.textMuted, text: 'Ficou de fora do teste.' }
} as const

function Results({ results }: { results: TryResult[] }) {
  return (
    <>
      {results.map((r, i) => {
        const { icon, color, text } = MARK[r.status]
        return (
          <View key={i} style={styles.result}>
            <Ionicons name={icon} size={18} color={color} />
            <Text style={styles.text}>
              <Text style={styles.strong}>{actionLabel(r.action)}:</Text> {r.detail || text}
            </Text>
          </View>
        )
      })}
    </>
  )
}

interface TryPanelProps {
  botId: string
  rule: BotRule
  place: BotPlace
}

function TryNow({ botId, rule, places }: { botId: string; rule: BotRule; places: Places }) {
  const [channelId, setChannelId] = useState<string | null>(null)
  const [state, setState] = useState<{ busy: boolean; results?: TryResult[]; error?: string }>({ busy: false })
  const answers = rule.actions.some((a) => isAnswer(a.type))
  const channel = channelId ?? rule.conditions.channel_ids[0] ?? places.channels[0]?.id ?? ''
  const run = async (): Promise<void> => {
    setState({ busy: true })
    try {
      setState({ busy: false, results: await tryRule(botId, rule, places.serverId, answers ? channel : '') })
    } catch (err) {
      setState({ busy: false, error: saveErrorText(err) })
    }
  }
  return (
    <View style={styles.panel}>
      <Text style={styles.hint}>O bot faz de verdade em {places.serverName}, como se você tivesse disparado a regra. Quem está no canal vê.</Text>
      {answers ? <PlaceSelect label="A resposta do teste sai em" kind="channel" options={places.channels} value={channel} onChange={setChannelId} /> : null}
      <Button title="Testar agora" variant="secondary" loading={state.busy} onPress={() => void run()} />
      <View accessibilityLiveRegion="polite" style={styles.results}>
        {state.results ? <Results results={state.results} /> : null}
        {state.error ? <Text style={styles.error}>{state.error}</Text> : null}
      </View>
    </View>
  )
}

/** "Testar agora": o bot faz de verdade, como se a pessoa tivesse disparado a regra. */
export function TryPanel({ botId, rule, place }: TryPanelProps) {
  const { places, installed } = place
  if (!installed || !places) return <Text style={styles.hint}>Adicione o bot a um servidor para poder testar.</Text>
  return <TryNow botId={botId} rule={rule} places={places} />
}

const styles = StyleSheet.create({
  panel: { gap: spacing.md },
  hint: { color: colors.textMuted, fontSize: fontSize.sm },
  results: { gap: spacing.sm },
  result: { flexDirection: 'row', gap: spacing.sm },
  text: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm },
  strong: { color: colors.textStrong, fontWeight: '600' },
  error: { color: colors.textDanger, fontSize: fontSize.sm }
})
