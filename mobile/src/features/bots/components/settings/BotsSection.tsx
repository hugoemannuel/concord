import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { PersonalTokensSection } from '../../../apitokens/components/PersonalTokensSection'
import { TabStrip } from '../../../team/components/kit/TabStrip'
import type { Bot } from '../../api/bots'
import { serverCountText } from '../../lib/listingView'
import { useMyBotsStore } from '../../store/myBotsStore'
import { BotHeading, BotStatusChip } from '../BotHeading'
import { BotDirectory } from '../directory/BotDirectory'
import { LoadGate } from '../LoadGate'
import { CreateBotForm } from './CreateBotForm'

const TABS = [
  { id: 'meus', label: 'Meus bots' },
  { id: 'vitrine', label: 'Vitrine' },
  { id: 'tokens', label: 'Tokens pessoais' }
] as const
type BotsTab = (typeof TABS)[number]['id']

function BotRow({ bot, onOpen }: { bot: Bot; onOpen: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${bot.name}`} onPress={onOpen} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <BotHeading bot={bot} line={bot.description || serverCountText(bot.server_count)}>
        <BotStatusChip bot={bot} />
        <Ionicons name="chevron-forward" size={18} color={colors.interactiveNormal} />
      </BotHeading>
    </Pressable>
  )
}

/** Meus bots: a lista e o criar. */
function MyBots({ onOpen }: { onOpen: (botId: string) => void }) {
  const { bots, failed, load } = useMyBotsStore()
  useEffect(() => void load(), [load])
  return (
    <LoadGate state={{ data: bots, failed, reload: () => void load() }} failedText="Não foi possível carregar os seus bots.">
      {(list) => (
        <>
          {list.map((bot) => (
            <BotRow key={bot.id} bot={bot} onOpen={() => onOpen(bot.id)} />
          ))}
          <CreateBotForm first={list.length === 0} onCreated={onOpen} />
        </>
      )}
    </LoadGate>
  )
}

/** Configurações → Bots e API: os que eu criei, a vitrine e os tokens da conta. */
export function BotsSection() {
  const router = useRouter()
  const [tab, setTab] = useState<BotsTab>('meus')
  const open = (botId: string): void => router.push({ pathname: '/bots/[botId]', params: { botId } })
  const add = (botId: string): void => router.push({ pathname: '/bots/[botId]/adicionar', params: { botId } })
  return (
    <View style={styles.section}>
      <Text style={styles.intro}>Bots são ajudantes que ficam no seu servidor: dão boas-vindas, respondem comandos, sorteiam, avisam. Qualquer pessoa pode criar o seu, com ou sem saber programar.</Text>
      <TabStrip bleed label="Bots e API" tabs={TABS} active={tab} onSelect={setTab} />
      {tab === 'meus' ? <MyBots onOpen={open} /> : null}
      {tab === 'vitrine' ? <BotDirectory onAdd={add} /> : null}
      {tab === 'tokens' ? <PersonalTokensSection /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  intro: { color: colors.textSecondary, fontSize: fontSize.sm },
  row: { padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  pressed: { backgroundColor: colors.bgAccent }
})
