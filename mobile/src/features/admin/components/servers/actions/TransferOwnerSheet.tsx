import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../../shared/theme/tokens'
import { Avatar } from '../../../../../shared/ui/Avatar'
import { Touchable } from '../../../../../shared/ui/Touchable'
import type { ServerMember } from '../../../api/admin'
import { useEditForm } from '../../../hooks/useEditForm'
import type { ServerActionRunner } from '../../../hooks/useServerAction'
import { personName } from '../../../lib/accounts'
import { validateTransferForm } from '../../../lib/serverActions'
import { EditSheet, type EditSheetBase } from '../../moderation/EditSheet'

interface CandidateRowProps {
  member: ServerMember
  checked: boolean
  disabled: boolean
  onSelect: (id: string) => void
}

function CandidateRow({ member, checked, disabled, onSelect }: CandidateRowProps) {
  const name = personName(member)
  return (
    <Touchable
      accessibilityRole="radio"
      accessibilityLabel={`${name}, @${member.username}`}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={() => onSelect(member.id)}
      style={[styles.row, checked && styles.checked]}
    >
      <Ionicons name={checked ? 'radio-button-on' : 'radio-button-off'} size={20} color={checked ? colors.textStrong : colors.interactiveNormal} />
      <Avatar name={name} uri={member.avatar_url} size={28} />
      <View style={styles.texts}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.username}>@{member.username}</Text>
      </View>
    </Touchable>
  )
}

interface TransferOwnerSheetProps extends EditSheetBase {
  candidates: readonly ServerMember[]
  onTransfer: ServerActionRunner['transferOwner']
}

/** Passar a posse a outro membro (gente, não bot): ninguém vem escolhido. */
export function TransferOwnerSheet({ candidates, onTransfer, ...sheet }: TransferOwnerSheetProps) {
  const [selectedId, setSelectedId] = useState('')
  const form = useEditForm(
    (reason) => validateTransferForm(selectedId, reason),
    (reason) => onTransfer(selectedId, reason),
    sheet.onClose
  )
  const select = (id: string): void => {
    setSelectedId(id)
    form.clearError()
  }
  return (
    <EditSheet {...sheet} title="Transferir posse do servidor" text="O membro escolhido passa a ser o dono do servidor na hora." submit="Transferir posse" tone="danger" locked={!selectedId} form={form}>
      {candidates.length === 0 ? (
        <Text style={styles.username}>Não há outro membro humano disponível para receber a posse.</Text>
      ) : (
        <View style={styles.field}>
          <Text style={styles.legend}>Novo dono</Text>
          <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" accessibilityRole="radiogroup" accessibilityLabel="Novo dono" style={styles.list}>
            {candidates.map((m) => (
              <CandidateRow key={m.id} member={m} checked={selectedId === m.id} disabled={sheet.pending} onSelect={select} />
            ))}
          </ScrollView>
        </View>
      )}
    </EditSheet>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  legend: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  list: { maxHeight: 224, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  row: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  checked: { backgroundColor: colors.bgAccent },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  username: { color: colors.textMuted, fontSize: fontSize.sm }
})
