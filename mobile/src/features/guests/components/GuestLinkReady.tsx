import * as Clipboard from 'expo-clipboard'
import { Share, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { TextLink } from '../../../shared/ui/TextLink'
import { GUEST_COPY } from '../lib/guestCopy'

/** O link gerado, para copiar ou mandar por outro app (o token não aparece de novo depois). */
export function GuestLinkReady({ link, onNew }: { link: string; onNew: () => void }) {
  const copy = (): void => {
    Clipboard.setStringAsync(link)
      .then(() => showToast(GUEST_COPY.copied))
      .catch(() => showToast(GUEST_COPY.copyFailed, 'error'))
  }
  const share = (): void => void Share.share({ message: link }).catch(() => {})
  return (
    <View style={styles.box}>
      <Text style={styles.text}>{GUEST_COPY.linkReady}</Text>
      <Text selectable accessibilityLabel="Link de visitante" style={styles.link}>
        {link}
      </Text>
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button title={GUEST_COPY.copy} onPress={copy} />
        </View>
        <View style={styles.action}>
          <Button title={GUEST_COPY.share} variant="secondary" onPress={share} />
        </View>
      </View>
      <TextLink title={GUEST_COPY.newLink} onPress={onNew} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.md },
  text: { color: colors.textSecondary, fontSize: fontSize.sm },
  link: { color: colors.textStrong, fontSize: fontSize.sm, fontFamily: 'monospace', padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  action: { flexGrow: 1, flexBasis: '45%' }
})
