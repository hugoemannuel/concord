import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ShareBar } from '../../../team/components/kit/FactCard'
import type { ComunicadoProgress } from '../../api/envios/comunicados'
import type { LastSend } from '../../hooks/envios/useComunicadoSend'
import { progressPercent } from '../../lib/envios/comunicado'

function Progress({ progress: p }: { progress: ComunicadoProgress }) {
  const percent = progressPercent(p)
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Andamento do envio" accessibilityValue={{ min: 0, max: 100, now: percent }} style={styles.box}>
      <Text style={styles.text}>
        {p.test ? 'Enviando o teste' : 'Enviando'}: {p.sent + p.failed} de {p.recipients}
      </Text>
      <ShareBar share={percent} />
      {p.failed > 0 ? <Text style={styles.warning}>{p.failed} sem receber até agora</Text> : null}
    </View>
  )
}

function Result({ last, onRetry }: { last: LastSend; onRetry: (last: LastSend) => void }) {
  const { sent, failed } = last.result
  return (
    <View style={styles.box}>
      <Text style={styles.text}>Pronto: {sent === 1 ? '1 conta recebeu' : `${sent} contas receberam`}.</Text>
      {failed.length > 0 ? (
        <>
          <Text style={styles.warning}>{failed.length === 1 ? '1 conta ficou sem receber.' : `${failed.length} contas ficaram sem receber.`}</Text>
          <Button title={`Mandar de novo só para quem faltou (${failed.length})`} variant="secondary" onPress={() => onRetry(last)} />
        </>
      ) : null}
    </View>
  )
}

interface SendStatusProps {
  progress: ComunicadoProgress | null
  busy: boolean
  last: LastSend | null
  onRetry: (last: LastSend) => void
}

/** O andamento do envio em curso ou o resultado do último. */
export function SendStatus({ progress, busy, last, onRetry }: SendStatusProps) {
  if (progress) return <Progress progress={progress} />
  if (busy) return <Text style={styles.text}>Enviando…</Text>
  if (last) return <Result last={last} onRetry={onRetry} />
  return <Text style={styles.muted}>O andamento e o resultado do envio aparecem aqui.</Text>
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  text: { color: colors.textStrong, fontSize: fontSize.md },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  warning: { color: colors.textWarning, fontSize: fontSize.sm }
})
