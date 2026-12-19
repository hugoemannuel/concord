import * as Clipboard from 'expo-clipboard'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import type { GameServer } from '../lib/gameServers'
import { openInstaller } from '../lib/openInstaller'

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

function InstallerAction({ url }: { url: string }) {
  return (
    <View style={styles.field}>
      <Button title="Baixar instalador de mods" variant="secondary" onPress={() => openInstaller(url)} />
      <Text style={styles.hint}>Para Windows. Baixa e instala todos os mods sozinho.</Text>
    </View>
  )
}

/** Um servidor: nome, versão, endereço (e a porta, quando o jogo pede à parte), a nota de apoio, o botão de copiar e o instalador de mods, se houver. */
export function GameServerCard({ server }: { server: GameServer }) {
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.name}>
        {server.name}
      </Text>
      <Field label="Versão" value={server.version} />
      <Field label="Endereço" value={server.address} mono />
      {server.port ? <Field label="Porta" value={String(server.port)} mono /> : null}
      {server.note ? <Text style={styles.hint}>{server.note}</Text> : null}
      <Button title="Copiar" onPress={() => copyAddress(server.address)} />
      {server.installerUrl ? <InstallerAction url={server.installerUrl} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.xl, borderRadius: 16, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  name: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  field: { gap: spacing.xs },
  label: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  value: { color: colors.textNormal, fontSize: fontSize.sm },
  mono: { fontFamily: 'monospace', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.bgInput }
})
