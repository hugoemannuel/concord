import { StyleSheet, Text, TextInput, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { useGameSuggestion } from '../hooks/useGameSuggestion'
import { MAX_SUGGESTION_LENGTH } from '../lib/gameSuggestion'

const QUESTION = 'Qual jogo você quer ver por aqui?'

/** Pergunta, campo e envio da sugestão de jogo (no anúncio e na tela dos servidores). */
export function SuggestionBox() {
  const { text, setText, status, error, canSend, submit } = useGameSuggestion()
  return (
    <View style={styles.box}>
      <Text style={styles.question}>{QUESTION}</Text>
      <TextInput
        accessibilityLabel={QUESTION}
        value={text}
        onChangeText={setText}
        placeholder="Ex.: Valheim, Project Zomboid…"
        placeholderTextColor={colors.textFaint}
        maxLength={MAX_SUGGESTION_LENGTH}
        returnKeyType="send"
        editable={status !== 'sending'}
        onSubmitEditing={() => void submit()}
        style={styles.input}
      />
      <Button title="Enviar sugestão" onPress={() => void submit()} disabled={!canSend} loading={status === 'sending'} />
      {status === 'sent' ? (
        <Text accessibilityRole="alert" style={styles.sent}>
          Valeu! Sua sugestão chegou para o time.
        </Text>
      ) : null}
      {status === 'error' ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  question: { color: colors.textNormal, fontSize: fontSize.md, fontWeight: '600' },
  input: { minHeight: MIN_TOUCH, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md, paddingHorizontal: spacing.md },
  sent: { color: colors.textPositive, fontSize: fontSize.sm },
  error: { color: colors.textDanger, fontSize: fontSize.sm }
})
