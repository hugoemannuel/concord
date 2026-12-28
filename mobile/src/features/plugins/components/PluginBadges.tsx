import { StyleSheet, Text } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../shared/theme/tokens'
import type { Plugin } from '../api/plugins'
import { isUnverified, pluginStatus, type StatusTone } from '../lib/pluginStatus'

const TONE: Record<StatusTone, string> = { muted: colors.textSecondary, warning: colors.textWarning, success: colors.textPositive, danger: colors.textDanger }

/** Em que pé o plugin está, para quem fez. */
export function StatusBadge({ plugin }: { plugin: Pick<Plugin, 'status' | 'link_enabled'> }) {
  const { label, tone } = pluginStatus(plugin)
  return <Text style={[styles.badge, { color: TONE[tone] }]}>{label}</Text>
}

/** Selo do plugin guardado na Salinha que o time ainda não aprovou. */
export function UnverifiedBadge({ plugin }: { plugin: Pick<Plugin, 'source' | 'status'> }) {
  return isUnverified(plugin) ? <Text style={[styles.badge, { color: colors.textWarning }]}>Não verificado</Text> : null
}

/** O aviso que acompanha o selo antes de ligar ou instalar. */
export function UnverifiedNotice({ plugin }: { plugin: Pick<Plugin, 'source' | 'status'> }) {
  if (!isUnverified(plugin)) return null
  return <Text style={styles.notice}>O time da Salinha não conferiu este plugin. Use só se você confia em quem fez, e nunca escreva senha nele.</Text>
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.md, overflow: 'hidden', backgroundColor: veil(0.08), fontSize: fontSize.xs, fontWeight: '600' },
  notice: { padding: spacing.md, borderRadius: radius.md, overflow: 'hidden', backgroundColor: 'rgba(240, 178, 50, 0.12)', color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 }
})
