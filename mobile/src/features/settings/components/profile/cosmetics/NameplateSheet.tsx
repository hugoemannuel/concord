import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { resolveNameplateMode, type NameplateMode } from '../../../../../shared/lib/cosmetics'
import { colors, fontSize, radius, spacing } from '../../../../../shared/theme/tokens'
import { Avatar } from '../../../../../shared/ui/Avatar'
import { Button } from '../../../../../shared/ui/Button'
import { ModalSheet } from '../../../../../shared/ui/ModalSheet'
import { Nameplate } from '../../../../../shared/ui/Nameplate'
import type { User } from '../../../../auth/store/authStore'
import { StyledName } from '../../../../profile/components/name/StyledName'
import type { ProfileEditing } from '../../../hooks/useProfileApply'
import { ChipGroup } from '../controls'

export const NAMEPLATE_LABEL: Record<NameplateMode, string> = { off: 'Desligada', banner: 'Usar o banner', custom: 'Imagem própria' }
const OPTIONS = (Object.keys(NAMEPLATE_LABEL) as NameplateMode[]).map((id) => ({ id, label: NAMEPLATE_LABEL[id] }))

/** "Faixa": a imagem atrás do nome nas listas (desligada, o banner ou uma imagem própria). Cada escolha já salva. */
export function NameplateSheet({ user, editing, onClose }: { user: User; editing: ProfileEditing; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null)
  const name = user.display_name || user.username
  const choose = async (mode: NameplateMode): Promise<void> => {
    // Imagem própria sem imagem ainda: escolher já liga a faixa.
    const pick = mode === 'custom' && !user.nameplate_custom_url
    setError(await (pick ? editing.pickImage('nameplate') : editing.setNameplate(mode)))
  }
  return (
    <ModalSheet title="Faixa" onClose={editing.saving ? undefined : onClose}>
      <View accessibilityLabel="Prévia" style={styles.preview}>
        <Nameplate url={user.nameplate_url} fade={colors.bgSurface} />
        <Avatar name={name} uri={user.avatar_url} size={36} decorationUrl={user.avatar_decoration_url} />
        <StyledName name={name} nameStyle={user.name_style} style={styles.name} />
      </View>
      <ChipGroup label="Faixa" options={OPTIONS} value={resolveNameplateMode(user.nameplate_mode)} onPick={(id) => void (editing.saving || choose(id as NameplateMode))} />
      {user.nameplate_custom_url ? (
        <View style={styles.row}>
          <Button title="Trocar imagem" variant="secondary" disabled={editing.saving} onPress={() => void editing.pickImage('nameplate').then(setError)} />
          <Button title="Remover faixa" variant="secondary" disabled={editing.saving} onPress={() => void editing.removeImage('nameplate').then(setError)} />
        </View>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  preview: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgSurface },
  name: { flex: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  error: { color: colors.textDanger, fontSize: fontSize.sm }
})
