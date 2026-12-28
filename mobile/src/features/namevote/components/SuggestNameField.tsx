import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { MAX_NAME, SUGGEST_HELP } from '../lib/nameVote'
import { useNameVoteStore } from '../store/nameVoteStore'

/** Campo de sugerir: o "enviar" do teclado ou o botão enviam; o retorno aparece no lugar da ajuda. */
export function SuggestNameField() {
  const { message, busy, suggest } = useNameVoteStore()
  const [draft, setDraft] = useState('')
  const send = (): void => void suggest(draft).then((ok) => ok && setDraft(''))
  return (
    <View style={styles.box}>
      <Input label="Sugerir um nome" placeholder="Digite um nome" value={draft} onChangeText={setDraft} maxLength={MAX_NAME} autoComplete="off" returnKeyType="send" onSubmitEditing={send} />
      <View style={styles.help}>
        <Text accessibilityLiveRegion="polite" style={styles.text}>
          {message ?? SUGGEST_HELP}
        </Text>
        <Text style={styles.count}>{`${draft.length}/${MAX_NAME}`}</Text>
      </View>
      <Button title="Sugerir" variant="secondary" onPress={send} loading={busy} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  help: { flexDirection: 'row', gap: spacing.md },
  text: { flex: 1, color: colors.textMuted, fontSize: fontSize.xs },
  count: { color: colors.textMuted, fontSize: fontSize.xs }
})
