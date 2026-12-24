import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { listDirectory } from '../../api/bots'
import { useLoad } from '../../hooks/useLoad'
import { useSettled } from '../../hooks/useSettled'
import { BotHeading } from '../BotHeading'
import { LoadGate } from '../LoadGate'

/** A vitrine: bots que o time da Salinha conferiu, com busca. */
export function BotDirectory({ onAdd }: { onAdd: (botId: string) => void }) {
  const [query, setQuery] = useState('')
  const wanted = useSettled(query.trim())
  const bots = useLoad(`busca:${wanted}`, () => listDirectory(wanted))
  return (
    <View style={styles.section}>
      <Text style={styles.muted}>O time da Salinha conferiu cada um destes.</Text>
      <Input label="Buscar bots" value={query} onChangeText={setQuery} autoCorrect={false} returnKeyType="search" />
      <LoadGate state={bots} failedText="Não foi possível carregar a vitrine.">
        {(list) =>
          list.length === 0 ? (
            <Text style={styles.muted}>{wanted ? 'Nenhum bot com esse nome.' : 'Ainda não há bots na vitrine.'}</Text>
          ) : (
            list.map((bot) => (
              <View key={bot.id} style={styles.card}>
                <BotHeading bot={bot} />
                <Text numberOfLines={3} style={styles.text}>
                  {bot.description}
                </Text>
                <Button title="Adicionar" label={`Adicionar ${bot.name}`} variant="secondary" onPress={() => onAdd(bot.id)} />
              </View>
            ))
          )
        }
      </LoadGate>
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  card: { gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  text: { color: colors.textNormal, fontSize: fontSize.sm }
})
