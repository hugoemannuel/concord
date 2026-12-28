import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import type { Proposal } from '../api/authorization'

function Notice({ children }: { children: ReactNode }) {
  return (
    <View style={styles.notice}>
      <Ionicons name="alert-circle-outline" size={20} color={colors.textWarning} />
      <Text style={styles.noticeText}>{children}</Text>
    </View>
  )
}

const Host = ({ children }: { children: string }) => <Text style={styles.host}>{children}</Text>

/** Quem pede: o domínio conferido ou o aviso de que ninguém garante quem é. */
function Identity({ host }: { host: string }) {
  if (!host) return <Notice>A Salinha não conferiu quem é este programa. O nome acima foi ele que informou. Só continue se foi você que começou este pedido.</Notice>
  return (
    <View style={styles.identity}>
      <Ionicons name="checkmark-circle" size={20} color={colors.textPositive} />
      <Text style={styles.text}>
        A Salinha conferiu: o pedido é de <Host>{host}</Host>.
      </Text>
    </View>
  )
}

/** Para onde a pessoa vai depois de responder. */
function Destination({ redirect }: { redirect: Proposal['redirect'] }) {
  if (redirect.kind === 'loopback') {
    return (
      <Notice>
        O pedido veio de um programa neste aparelho. Só continue se você acabou de ligar esse programa. Depois, você volta para <Host>{redirect.host}</Host>.
      </Notice>
    )
  }
  return (
    <Text style={styles.text}>
      {redirect.kind === 'app' ? 'Depois, abre o programa instalado neste aparelho: ' : 'Depois, você volta para '}
      <Host>{redirect.host}</Host>.
    </Text>
  )
}

/** Quem pede e para onde a pessoa volta. O nome vem do programa: é só texto, e nunca passa de três linhas. */
export function ProposalOrigin({ proposal }: { proposal: Proposal }) {
  return (
    <View style={styles.box}>
      <Text accessibilityRole="header" numberOfLines={3} style={styles.title}>
        Ligar {proposal.client.name || 'Programa sem nome'} à sua conta?
      </Text>
      <Identity host={proposal.client.host} />
      <Destination redirect={proposal.redirect} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.md },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  identity: { flexDirection: 'row', gap: spacing.sm },
  text: { flexShrink: 1, color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 },
  host: { color: colors.textStrong, fontWeight: '700' },
  notice: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: 'rgba(240,178,50,0.12)' },
  noticeText: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 }
})
