import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { errorMessage } from '../../../shared/lib/errorMessage'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { githubUsernameError } from '../lib/proposals'
import { useProposalStore } from '../store/proposalStore'

/** Time tech: o usuário do GitHub vira o responsável pela issue dos cards que a pessoa pegar. */
export function GithubUsernameSheet({ onClose }: { onClose: () => void }) {
  const [value, setValue] = useState(() => useProposalStore.getState().githubUsername ?? '')
  const [saving, setSaving] = useState(false)
  const error = githubUsernameError(value)

  const save = async (): Promise<void> => {
    if (error) return
    setSaving(true)
    try {
      await useProposalStore.getState().saveGithubUsername(value)
      onClose()
    } catch (err) {
      showToast(errorMessage(err, 'Não foi possível salvar.'), 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalSheet title="Seu usuário do GitHub" onClose={saving ? undefined : onClose}>
      <Text style={styles.text}>Quando você pegar um card, a issue dele no GitHub fica com você como responsável.</Text>
      <Input label="Usuário do GitHub" placeholder="seu-usuario" autoCapitalize="none" autoCorrect={false} spellCheck={false} value={value} error={error} onChangeText={setValue} autoFocus />
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" onPress={onClose} disabled={saving} />
        <Button title={saving ? 'Salvando...' : 'Salvar'} onPress={() => void save()} disabled={saving || Boolean(error)} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  text: { color: colors.textSecondary, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }
})
