import type { ReactNode } from 'react'
import { StyleSheet, Text } from 'react-native'
import { colors } from '../../../../shared/theme/tokens'
import { openLink } from '../../../bots/lib/openLink'

/** Host de verdade do link (o leitor de tela diz para onde vai). */
function hostOf(href: string): string {
  try {
    return new URL(href).host
  } catch {
    return href
  }
}

/** Link no meio do texto. `href` já conferido (safeHref): só http e https passam. */
export function LinkText({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Text accessibilityRole="link" accessibilityHint={`Abre ${hostOf(href)}`} style={styles.link} onPress={() => openLink(href)}>
      {children}
    </Text>
  )
}

const styles = StyleSheet.create({ link: { color: colors.textLink } })
