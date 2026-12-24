import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { LinkText } from '../../chat/components/markdown/LinkText'
import { INVITE_WEB_ORIGIN } from '../../servers/lib/inviteLink'

/** O que, por ora, só existe no computador e na web: uma linha, com o link, onde a pessoa procuraria. */
export function ComputerNote({ children }: { children: string }) {
  return (
    <Text style={styles.text}>
      {children} <LinkText href={INVITE_WEB_ORIGIN}>{new URL(INVITE_WEB_ORIGIN).host}</LinkText>
    </Text>
  )
}

const styles = StyleSheet.create({ text: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 20 } })
