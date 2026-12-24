import type { ComponentType } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { KeyboardScreen } from '../../../shared/ui/KeyboardScreen'
import { findSection, type SettingsSectionId } from '../lib/settingsNav'
import { MyAccountSection } from './account/MyAccountSection'
import { ProfilesSection } from './profile/ProfilesSection'
import { PrivacySection } from './privacy/PrivacySection'
import { BotsSection } from '../../bots/components/settings/BotsSection'
import { UserPluginsNote } from '../../plugins/components/PluginNotes'
import { CreditosSection } from '../../creditos/components/CreditosSection'
import { GameAccountsSection } from '../../riot/components/GameAccountsSection'
import { AppSettingsSection } from '../../appUpdate/components/AppSettingsSection'
import { MutedNotifications } from '../../notifications/components/MutedNotifications'
import { VoiceSettingsSection } from '../../voice/components/VoiceSettingsSection'

/** O que cada seção mostra (seção nova = uma linha aqui e no settingsNav). */
const CONTENT: Record<SettingsSectionId, ComponentType> = {
  account: MyAccountSection,
  creditos: CreditosSection,
  games: GameAccountsSection,
  profiles: ProfilesSection,
  privacy: PrivacySection,
  plugins: UserPluginsNote,
  bots: BotsSection,
  voice: VoiceSettingsSection,
  notifications: MutedNotifications,
  app: AppSettingsSection
}

/** Uma seção das Configurações em tela cheia, com o voltar para a lista (como no Discord mobile). */
export function SettingsSectionScreen({ id, onBack }: { id: string | undefined; onBack: () => void }) {
  const section = findSection(id)
  const Content = section && CONTENT[section.id]
  return (
    <KeyboardScreen style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <Text accessibilityRole="header" style={styles.title}>
          {section?.label ?? 'Configurações'}
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {Content ? <Content /> : null}
        {section ? null : <Text style={styles.empty}>Seção não encontrada.</Text>}
      </ScrollView>
    </KeyboardScreen>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  content: { padding: spacing.lg },
  empty: { color: colors.textMuted, fontSize: fontSize.md }
})
