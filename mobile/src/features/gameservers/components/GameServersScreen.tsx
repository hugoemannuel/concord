import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { PathIcon } from '../../../shared/ui/PathIcon'
import { GAMEPAD_PATHS } from '../../../shared/ui/icons/hubIcons'
import { useGameSuggestionList } from '../hooks/useGameSuggestionList'
import { GAME_SERVERS } from '../lib/gameServers'
import { GameServerCard } from './GameServerCard'
import { ReceivedSuggestions } from './ReceivedSuggestions'
import { SuggestionBox } from './SuggestionBox'

/** Tela dos servidores de jogos (aberta pelo hub Melhorias e pelo anúncio). */
export function GameServersScreen({ onBack }: { onBack: () => void }) {
  const received = useGameSuggestionList()
  const { top } = useSafeAreaInsets()
  // A caixa de sugestão fica no fim: sem isto o teclado cobre o campo (edge-to-edge).
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={top}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <PathIcon paths={GAMEPAD_PATHS} color="#38bdf8" size={24} />
        <Text accessibilityRole="header" style={styles.title}>
          Servidores de Jogos
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.intro}>Servidores da Salinha para jogar com a galera. Copie o endereço e entre pelo jogo.</Text>
        {GAME_SERVERS.map((server) => (
          <GameServerCard key={server.id} server={server} />
        ))}
        <SuggestionBox />
        {received ? <ReceivedSuggestions suggestions={received} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  content: { gap: spacing.lg, padding: spacing.lg },
  intro: { color: colors.textMuted, fontSize: fontSize.sm }
})
