import { useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { charCount } from '../../../profile/lib/profileValidation'
import { setMemberNickname } from '../../api/servers'
import { actionErrorMessage } from '../../lib/permissionErrors'
import { MAX_NICKNAME, normalizeNickname } from '../../lib/serverNames'
import { useServerMembersStore } from '../../store/serverMembersStore'
import type { NicknameTarget } from './moderationTarget'

/** O aviso depois de salvar (o do desktop): o próprio ou o de outra pessoa, mudado ou redefinido. */
export function nicknameToast(target: Pick<NicknameTarget, 'self' | 'displayName'>, nickname: string | null): string {
  if (nickname) return target.self ? `Seu apelido agora é ${nickname}.` : `O apelido de ${target.displayName} agora é ${nickname}.`
  return target.self ? 'Seu apelido foi redefinido.' : `O apelido de ${target.displayName} foi redefinido.`
}

/** "Alterar apelido": vale só neste servidor e não mexe no nome de exibição. Vazio ou "Redefinir" tira. */
export function NicknameSheet({ target, onClose }: { target: NicknameTarget; onClose: () => void }) {
  const [value, setValue] = useState(target.nickname ?? '')
  const [busy, setBusy] = useState(false)
  const check = normalizeNickname(value)
  const save = async (raw: string): Promise<void> => {
    const result = normalizeNickname(raw)
    if (!result.ok) return
    setBusy(true)
    try {
      const saved = await setMemberNickname(target.serverId, target.userId, result.nickname ?? '')
      useServerMembersStore.getState().patchMember(target.serverId, target.userId, { nickname: saved?.nickname ?? result.nickname })
      showToast(nicknameToast(target, result.nickname))
      onClose()
    } catch (err) {
      showToast(actionErrorMessage(err, 'Não foi possível alterar o apelido.'), 'error')
      setBusy(false)
    }
  }
  return (
    <ModalSheet title={target.self ? 'Alterar apelido' : `Alterar apelido de ${target.name}`} onClose={busy ? undefined : onClose}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>Apelido</Text>
        <Text style={[styles.label, !check.ok && styles.error]}>
          {charCount(value.trim())}/{MAX_NICKNAME}
        </Text>
      </View>
      <TextInput accessibilityLabel="Apelido" autoFocus value={value} onChangeText={setValue} placeholder={target.displayName} placeholderTextColor={colors.textFaint} style={styles.input} onSubmitEditing={() => void save(value)} />
      {check.ok ? null : <Text style={[styles.hint, styles.error]}>{check.error}</Text>}
      <Text style={styles.hint}>{target.self ? 'Seu nome' : 'O nome'} só muda neste servidor, para todo mundo daqui. O nome de exibição e o @ continuam os mesmos.</Text>
      <View style={styles.actions}>
        <Button title="Redefinir" variant="secondary" onPress={() => void save('')} disabled={busy || !target.nickname} />
        <Button title={busy ? 'Salvando...' : 'Salvar'} onPress={() => void save(value)} disabled={busy || !check.ok} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  labelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700' },
  error: { color: colors.textDanger },
  input: { minHeight: MIN_TOUCH, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  actions: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm, marginTop: spacing.md }
})
