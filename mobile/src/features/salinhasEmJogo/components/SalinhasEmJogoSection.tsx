import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import { fetchOptIn, saveOptIn } from '../api/salinhas'
import { errorText } from '../lib/errorText'

const SWITCH_LABEL = 'Participar de Salinhas em Jogo'
const HELP = 'Os membros podem publicar vagas e desafios para outros servidores, e as partidas dos outros aparecem para eles.'

/** Seção "Salinhas em Jogo" das configurações do servidor (Gerenciar servidor). */
export function SalinhasEmJogoSection({ serverId }: { serverId: string }) {
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let alive = true
    fetchOptIn(serverId)
      .then((v) => alive && setEnabled(v.enabled))
      .catch((err) => console.error('[salinhas] opção:', err))
    return () => {
      alive = false
    }
  }, [serverId])

  const change = (next: boolean): void => {
    const before = enabled
    setEnabled(next)
    setSaving(true)
    saveOptIn(serverId, next)
      .catch((err: unknown) => {
        setEnabled(before)
        showToast(errorText(err, 'Não deu para salvar.'), 'error')
      })
      .finally(() => setSaving(false))
  }

  return (
    <View style={styles.section}>
      <SwitchRow title={SWITCH_LABEL} description={HELP} value={enabled ?? true} disabled={enabled === null || saving} onChange={change} />
      {enabled === false ? (
        <View accessibilityLiveRegion="polite" style={styles.warn}>
          <Text style={styles.warnTitle}>Fora de Salinhas em Jogo.</Text>
          <Text style={styles.text}>As partidas já publicadas por aqui saem do painel e quem confirmou presença recebe um aviso do Salinha Bot.</Text>
        </View>
      ) : (
        <View style={styles.points}>
          <Text style={styles.text}>Quem aceita uma vaga ou um duelo daqui entra como convidado só na call da partida, sem virar membro.</Text>
          <Text style={styles.text}>O acesso do convidado acaba sozinho no fim da partida.</Text>
        </View>
      )}
      <Text style={styles.foot}>Só quem tem a permissão Gerenciar servidor muda essa opção. Ela já vem ligada em todos os servidores.</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  warn: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(252,181,41,0.35)', backgroundColor: 'rgba(252,181,41,0.10)' },
  warnTitle: { color: colors.textWarning, fontSize: fontSize.sm, fontWeight: '700' },
  points: { gap: spacing.sm },
  text: { color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 },
  foot: { color: colors.textMuted, fontSize: fontSize.xs }
})
