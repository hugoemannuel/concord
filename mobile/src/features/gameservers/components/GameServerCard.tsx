import * as Clipboard from 'expo-clipboard'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import type { GameServer } from '../lib/gameServers'

function copyAddress(address: string): void {
  Clipboard.setStringAsync(address)
    .then(() => showToast('Endereço copiado!'))
    .catch(() => showToast('Não foi possível copiar.', 'error'))
}

function Field({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Text selectable style={[styles.value, mono && styles.mono]}>
        {value}
      </Text>
    </View>
  )
}

/** Um servidor: nome, versão, endereço (e a porta, quando o jogo pede à parte) e o botão de copiar. */
export function GameServerCard({ server }: { server: GameServer }) {
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.name}>
        {server.name}
      </Text>
      <Field label="Versão" value={server.version} />
      <Field label="Endereço" value={server.address} mono />
      {server.port ? <Field label="Porta" value={String(server.port)} mono /> : null}
      <Button title="Copiar" onPress={() => copyAddress(server.address)} />
    </View>
  )
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.xl, borderRadius: 16, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  name: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  field: { gap: spacing.xs },
  label: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  value: { color: colors.textNormal, fontSize: fontSize.sm },
  mono: { fontFamily: 'monospace', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.bgInput }
})
