import { StyleSheet, Text, View } from 'react-native'
import { copyText } from '../../../shared/lib/copyText'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { SideScroll } from '../../../shared/ui/SideScroll'

interface CodeBlockProps {
  title: string
  /** O que vai para a área de transferência. */
  code: string
  /** O que aparece, quando há algo a esconder. */
  shown?: string
}

/** Código pronto para copiar, com o nome do arquivo em cima. */
export function CodeBlock({ title, code, shown = code }: CodeBlockProps) {
  return (
    <View style={styles.box}>
      <View style={styles.header}>
        <Text numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        <IconButton icon="copy-outline" label={`Copiar ${title}`} onPress={() => void copyText(code, 'Copiado.')} />
      </View>
      <SideScroll showsHorizontalScrollIndicator contentContainerStyle={styles.scroll}>
        <Text accessibilityLabel={title} style={styles.code}>
          {shown.trimEnd()}
        </Text>
      </SideScroll>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgInput, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  title: { flex: 1, color: colors.textMuted, fontFamily: 'monospace', fontSize: fontSize.xs },
  scroll: { padding: spacing.md },
  code: { color: colors.textNormal, fontFamily: 'monospace', fontSize: fontSize.xs, lineHeight: 18 }
})
