import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'

/** O que o campo está fazendo além de escrever: responder a alguém ou editar uma mensagem. */
export type ComposerContext = { kind: 'reply'; messageId: string; authorName: string; preview: string } | { kind: 'edit'; messageId: string }

/** Barra em cima do campo (ReplyBar do desktop): "Respondendo a @fulano" ou "Editando mensagem", com o X para cancelar. */
export function ComposerContextBar({ context, onCancel }: { context: ComposerContext; onCancel: () => void }) {
  const editing = context.kind === 'edit'
  return (
    <View style={styles.bar}>
      <Text numberOfLines={1} style={styles.text}>
        {editing ? (
          <Text style={styles.strong}>Editando mensagem</Text>
        ) : (
          <>
            Respondendo a <Text style={styles.strong}>@{context.authorName}</Text>
            {context.preview ? <Text style={styles.preview}>  {context.preview}</Text> : null}
          </>
        )}
      </Text>
      <IconButton icon="close-circle" label={editing ? 'Cancelar edição' : 'Cancelar resposta'} onPress={onCancel} />
    </View>
  )
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgFloating,
    paddingLeft: spacing.md
  },
  text: { flex: 1, color: colors.textSecondary, fontSize: fontSize.sm },
  strong: { color: colors.textStrong, fontWeight: '600' },
  preview: { color: colors.textMuted }
})
