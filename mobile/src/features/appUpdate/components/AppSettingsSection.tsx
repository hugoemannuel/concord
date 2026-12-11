import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { installedVersionCode, isDevBuild } from '../lib/installedVersion'
import { checkNow, type ManualCheck } from '../lib/updateFlow'
import { useAppUpdateStore } from '../store/appUpdateStore'

const RESULT: Record<ManualCheck, string> = {
  dev: 'Versão de desenvolvimento: a atualização automática fica desligada.',
  unavailable: 'Não foi possível procurar agora. Tente de novo em instantes.',
  latest: 'Você já tem a versão mais recente.',
  downloading: 'Versão nova encontrada. Baixando…'
}

/** O que acontece com o download (vale também para o que começou sozinho ao abrir o app). */
function statusText(status: string): string | null {
  if (status === 'downloading') return 'Baixando a versão nova…'
  if (status === 'ready') return 'Pronto. O instalador abre quando você não estiver em chamada.'
  if (status === 'failed') return 'O download falhou. Tente de novo.'
  return null
}

/** Configurações → Aplicativo: a versão instalada e "Procurar atualização" (o APK da Salinha, ADR 0084). */
export function AppSettingsSection() {
  const status = useAppUpdateStore((s) => s.status)
  const [result, setResult] = useState<ManualCheck | null>(null)
  const [checking, setChecking] = useState(false)
  const version = installedVersionCode()
  const check = (): void => {
    setChecking(true)
    checkNow()
      .then(setResult)
      .finally(() => setChecking(false))
  }
  const message = statusText(status) ?? (result ? RESULT[result] : null)
  return (
    <View style={styles.body}>
      <View style={styles.box}>
        <Text style={styles.muted}>Versão instalada</Text>
        <Text style={styles.version}>{isDevBuild() ? 'Desenvolvimento' : version !== null ? String(version) : '—'}</Text>
      </View>
      <Button title="Procurar atualização" onPress={check} loading={checking} disabled={checking || status === 'downloading'} />
      {message ? (
        <Text accessibilityLiveRegion="polite" style={styles.muted}>
          {message}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  box: { gap: spacing.xs, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.bgSurface },
  version: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  muted: { color: colors.textMuted, fontSize: fontSize.sm }
})
