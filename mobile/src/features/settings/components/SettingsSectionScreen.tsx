import type { ComponentType } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { KeyboardScreen } from '../../../shared/ui/KeyboardScreen'
import { findSection, type SettingsSectionId } from '../lib/settingsNav'
import { AppearanceSection } from '../../appearance/components/AppearanceSection'
import { MyAccountSection } from './account/MyAccountSection'
import { ProfilesSection } from './profile/ProfilesSection'
import { PrivacySection } from './privacy/PrivacySection'
import { BotsSection } from '../../bots/components/settings/BotsSection'
import { PluginsSection } from '../../plugins/components/settings/PluginsSection'
import { ActivitySection } from '../../activity/components/ActivitySection'
import { McpSection } from '../../mcp/components/McpSection'
import { CreditosSection } from '../../creditos/components/CreditosSection'
import { ContasDeJogoSection } from '../../jogos/components/ContasDeJogoSection'
import { AppSettingsSection } from '../../appUpdate/components/AppSettingsSection'
import { NotificationsSection } from '../../notifications/components/NotificationsSection'
import { VoiceSettingsSection } from '../../voice/components/VoiceSettingsSection'

/** O que cada seção mostra (seção nova = uma linha aqui e no settingsNav). */
const CONTENT: Record<SettingsSectionId, ComponentType<{ initialServerId?: string }>> = {
  account: MyAccountSection,
  creditos: CreditosSection,
  games: ContasDeJogoSection,
  profiles: ProfilesSection,
  activity: ActivitySection,
  privacy: PrivacySection,
  ia: McpSection,
  plugins: PluginsSection,
  bots: BotsSection,
  appearance: AppearanceSection,
  voice: VoiceSettingsSection,
  notifications: NotificationsSection,
  app: AppSettingsSection
}

/** Seções com lista própria (virtualizada, com puxar para atualizar): rolam sozinhas, sem o ScrollView em volta. */
const OWN_LIST: ReadonlySet<SettingsSectionId> = new Set(['creditos'])

function SectionBody({ id, serverId }: { id: SettingsSectionId | undefined; serverId?: string }) {
  const Content = id && CONTENT[id]
  if (Content && OWN_LIST.has(id)) return <Content />
  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {Content ? <Content initialServerId={serverId} /> : <Text style={styles.empty}>Seção não encontrada.</Text>}
    </ScrollView>
  )
}

/** Uma seção das Configurações em tela cheia, com o voltar para a lista (como no Discord mobile). */
export function SettingsSectionScreen({ id, serverId, onBack }: { id: string | undefined; /** Perfis: começa no perfil deste servidor. */ serverId?: string; onBack: () => void }) {
  const section = findSection(id)
  return (
    <KeyboardScreen style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <Text accessibilityRole="header" style={styles.title}>
          {section?.label ?? 'Configurações'}
        </Text>
      </View>
      <SectionBody id={section?.id} serverId={serverId} />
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
