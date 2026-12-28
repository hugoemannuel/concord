import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { useEffect } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import type { Bot } from '../../api/bots'
import { serverCountText } from '../../lib/listingView'
import { useMyBotsStore } from '../../store/myBotsStore'
import { BotHeading, BotStatusChip } from '../BotHeading'
import { PersonalTokensSection } from '../../../apitokens/components/PersonalTokensSection'
import { ComputerNote } from '../ComputerNote'
import { LoadGate } from '../LoadGate'
import { CreateBotForm } from './CreateBotForm'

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

/** Configurações → Bots e API: os que eu criei e o criar. */
export function BotsSection() {
  const router = useRouter()
  const { bots, failed, load } = useMyBotsStore()
  useEffect(() => void load(), [load])
  const open = (botId: string): void => router.push({ pathname: '/bots/[botId]', params: { botId } })
  return (
    <View style={styles.section}>
      <Text style={styles.intro}>Bots são ajudantes que ficam no seu servidor: dão boas-vindas, respondem comandos, sorteiam, avisam. Qualquer pessoa pode criar o seu, com ou sem saber programar.</Text>
      <LoadGate state={{ data: bots, failed, reload: () => void load() }} failedText="Não foi possível carregar os seus bots.">
        {(list) => (
          <>
            {list.map((bot) => (
              <BotRow key={bot.id} bot={bot} onOpen={() => open(bot.id)} />
            ))}
            <CreateBotForm first={list.length === 0} onCreated={open} />
          </>
        )}
      </LoadGate>
      <PersonalTokensSection />
      <ComputerNote>As regras do bot e criar com IA ficam no computador ou na web, em Configurações, Bots e API:</ComputerNote>
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  intro: { color: colors.textSecondary, fontSize: fontSize.sm },
  row: { padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  pressed: { backgroundColor: colors.bgAccent }
})
