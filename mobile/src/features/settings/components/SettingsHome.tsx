import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { openWeb } from '../../../shared/lib/openWeb'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { KeyboardScreen } from '../../../shared/ui/KeyboardScreen'
import { useAuthStore } from '../../auth/store/authStore'
import { StyledName } from '../../profile/components/name/StyledName'
import { TeamEntry } from '../../team/components/TeamEntry'
import { LegalFooter } from '../../legal/components/LegalLinks'
import { HELP_URL } from '../../legal/lib/legalLinks'
import { useHiddenSections } from '../hooks/useHiddenSections'
import { groupedSections, type SettingsSectionId } from '../lib/settingsNav'
import { signOutHere, type SignOutSteps } from '../lib/signOut'
import { SettingsSearch } from './SettingsSearch'

type OpenSection = (id: SettingsSectionId) => void

interface SettingsHomeProps extends SignOutSteps {
  onBack: () => void
  onOpenSection: OpenSection
}

/** Quem está conectado; tocar abre os perfis. */
function ProfileRow({ onOpenSection }: { onOpenSection: OpenSection }) {
  const user = useAuthStore((s) => s.user)
  if (!user) return null
  const name = user.display_name || user.username
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${name}. Editar perfis`} onPress={() => onOpenSection('profiles')} style={({ pressed }) => [styles.profile, pressed && styles.pressed]}>
      <Avatar name={name} uri={user.avatar_url} decorationUrl={user.avatar_decoration_url} size={48} />
      <View style={styles.profileTexts}>
        <StyledName name={name} nameStyle={user.name_style} style={styles.name} />
        <View style={styles.editRow}>
          <Text style={styles.editText}>Editar perfis</Text>
          <Ionicons name="pencil" size={12} color={colors.textMuted} />
        </View>
      </View>
    </Pressable>
  )
}

/** As seções por grupo, já filtradas pela busca. */
function SectionList({ query, onOpenSection }: { query: string; onOpenSection: OpenSection }) {
  const groups = groupedSections(useHiddenSections(), query)
  if (groups.length === 0) return <Text style={styles.empty}>Nada encontrado para “{query.trim()}”.</Text>
  return groups.map((group) => (
    <View key={group.id} style={styles.group}>
      <Text accessibilityRole="header" style={styles.groupTitle}>
        {group.label}
      </Text>
      <View style={styles.list}>
        {group.sections.map((s) => (
          <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={s.label} onPress={() => onOpenSection(s.id)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            <Text style={styles.rowText}>{s.label}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.interactiveNormal} />
          </Pressable>
        ))}
      </View>
    </View>
  ))
}

function HelpRow() {
  return (
    <View style={styles.list}>
      <Pressable accessibilityRole="link" accessibilityLabel="Central de Ajuda" onPress={() => openWeb(HELP_URL)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <Text style={styles.rowText}>Central de Ajuda</Text>
        <Ionicons name="help-circle-outline" size={20} color={colors.interactiveNormal} />
      </Pressable>
    </View>
  )
}

/** Tela de Configurações no celular: o perfil, a busca, a lista de seções (uma abre por vez), a ajuda e o Sair. */
export function SettingsHome({ onBack, onOpenSection, ...steps }: SettingsHomeProps) {
  const [query, setQuery] = useState('')
  const [leaving, setLeaving] = useState(false)
  const signOut = (): void => {
    setLeaving(true)
    void signOutHere(steps)
  }
  return (
    <KeyboardScreen style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <Text accessibilityRole="header" style={styles.title}>
          Configurações
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ProfileRow onOpenSection={onOpenSection} />
        <SettingsSearch query={query} onQuery={setQuery} />
        <SectionList query={query} onOpenSection={onOpenSection} />
        {query.trim() ? null : <TeamEntry />}
        <HelpRow />
        <Button title={leaving ? 'Saindo…' : 'Sair'} variant="danger" onPress={signOut} disabled={leaving} />
        <LegalFooter />
      </ScrollView>
    </KeyboardScreen>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  content: { gap: spacing.xl, padding: spacing.lg },
  profile: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: MIN_TOUCH, borderRadius: radius.md },
  profileTexts: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  editRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  editText: { color: colors.textMuted, fontSize: fontSize.xs },
  group: { gap: spacing.sm },
  groupTitle: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  list: { borderRadius: radius.md, backgroundColor: colors.bgInput, overflow: 'hidden' },
  row: { minHeight: MIN_TOUCH + 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg },
  rowText: { color: colors.textNormal, fontSize: fontSize.md },
  pressed: { backgroundColor: colors.bgAccent },
  empty: { color: colors.textMuted, fontSize: fontSize.md }
})
