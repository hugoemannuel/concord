import { useState, type ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { IconButton } from '../../../shared/ui/IconButton'

interface ExpressionDetailsProps {
  image: ReactNode
  title: string
  /** "de Salinha dos amigos". */
  origin: string
  /** Pode apagar: o nome da ação, a pergunta e o que fazer. */
  remove?: { label: string; question: string; run: () => Promise<void> }
  onClose: () => void
}

/** Segurou um emoji ou figurinha no seletor: a imagem, de onde vem e apagar (no desktop, o rodapé e a lixeira do mouse). */
export function ExpressionDetails({ image, title, origin, remove, onClose }: ExpressionDetailsProps) {
  const [asking, setAsking] = useState(false)
  return (
    <View accessibilityLiveRegion="polite" style={styles.bar}>
      <View style={styles.image}>{image}</View>
      <View style={styles.texts}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.origin} numberOfLines={1}>
          {origin}
        </Text>
      </View>
      {remove ? <IconButton icon="trash-outline" label={remove.label} danger onPress={() => setAsking(true)} /> : null}
      <IconButton icon="close" label="Fechar" onPress={onClose} />
      {remove && asking ? (
        <ConfirmSheet
          title={remove.label}
          confirmLabel="Excluir"
          onClose={() => setAsking(false)}
          onConfirm={async () => {
            await remove.run()
            onClose()
          }}
        >
          {remove.question}
        </ConfirmSheet>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.xs, borderRadius: radius.md, backgroundColor: colors.bgAccent },
  image: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  texts: { flex: 1, minWidth: 0 },
  title: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  origin: { color: colors.textMuted, fontSize: fontSize.xs }
})
