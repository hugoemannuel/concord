import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { expiryLabel } from '../../invitelinks/lib/inviteOptions'
import { permissionsLabel } from '../../oauth/lib/permissionLabels'
import type { PersonalToken } from '../api/tokens'
import { usedLabel } from '../lib/tokenDraft'

const two = (n: number): string => String(n).padStart(2, '0')

/** "20/12/2026", no fuso do aparelho. */
function dateLabel(iso: string): string {
  const d = new Date(iso)
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`
}

function Row({ token, now, onAsk }: { token: PersonalToken; now: number; onAsk: () => void }) {
  const { name, scopes, created_at, last_used_at, expires_at } = token
  const expired = expires_at !== undefined && Date.parse(expires_at) <= now
  return (
    <View style={styles.row}>
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.text}>{permissionsLabel(scopes)}</Text>
      <Text style={styles.muted}>Criado em {dateLabel(created_at)}</Text>
      <Text style={styles.muted}>{usedLabel(last_used_at, now)}</Text>
      <Text style={[styles.muted, expired && styles.expired]}>{expiryLabel(expires_at ?? null, now)}</Text>
      <View style={styles.action}>
        <Button title="Apagar" label={`Apagar ${name}`} variant="secondary" onPress={onAsk} />
      </View>
    </View>
  )
}

/** Os tokens da conta, com o apagar. */
export function TokenList({ tokens, now, onRemove }: { tokens: PersonalToken[]; now: number; onRemove: (id: string) => Promise<void> }) {
  const [asking, setAsking] = useState<PersonalToken | null>(null)
  if (tokens.length === 0) return <Text style={styles.empty}>Nenhum token ainda.</Text>
  return (
    <View style={styles.list}>
      {tokens.map((t) => (
        <Row key={t.id} token={t} now={now} onAsk={() => setAsking(t)} />
      ))}
      {asking ? (
        <ConfirmSheet title={`Apagar ${asking.name}?`} confirmLabel="Apagar token" onConfirm={() => onRemove(asking.id)} onClose={() => setAsking(null)}>
          O que usa este token para de funcionar na hora. Não dá para desfazer.
        </ConfirmSheet>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  text: { color: colors.textSecondary, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.xs },
  expired: { color: colors.textDanger },
  action: { alignItems: 'flex-start', marginTop: spacing.xs },
  empty: { padding: spacing.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center' }
})
