import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { TextAreaField } from '../../../team/components/kit/Fields'
import { isTested, MAX_TEXT, sendBlocker, textProblem, type ComunicadoDraft } from '../../lib/envios/comunicado'
import { useComunicadoDraftStore } from '../../store/comunicadoDraftStore'
import { AudiencePicker } from './AudiencePicker'

function TestStatus({ draft }: { draft: ComunicadoDraft }) {
  if (draft.testedText === null) return null
  if (isTested(draft)) return <Text style={styles.good}>Chegou na sua DM. Confira lá como ficou.</Text>
  return <Text style={styles.warning}>Você mudou o texto depois do teste: mande para você de novo.</Text>
}

function sendLabel({ audience, picked }: ComunicadoDraft, accounts: number | null): string {
  if (audience === 'all') return accounts === null ? 'Mandar para todas as contas' : `Mandar para todas as contas (${accounts})`
  if (picked.length === 0) return 'Mandar para as pessoas escolhidas'
  return picked.length === 1 ? 'Mandar para 1 pessoa' : `Mandar para ${picked.length} pessoas`
}

interface ComposerProps {
  /** Quantas contas "todas" alcança; null enquanto carrega. */
  accounts: number | null
  busy: 'test' | 'send' | null
  /** Outro envio está em andamento (deste ou de outra pessoa do time). */
  sendingElsewhere: boolean
  onTest: () => void
  onSend: () => void
}

/** Escrever, mandar só para si e, só então, mandar de verdade. */
export function ComunicadoComposer({ accounts, busy, sendingElsewhere, onTest, onSend }: ComposerProps) {
  const { draft, setText, setAudience, pick, unpick } = useComunicadoDraftStore()
  const blocker = sendingElsewhere ? 'Tem um envio em andamento. Espere terminar.' : sendBlocker(draft)
  const stuck = busy !== null || sendingElsewhere
  return (
    <>
      <TextAreaField label="1. Escreva o texto" value={draft.text} max={MAX_TEXT} onChange={setText} />
      <Text style={styles.step}>2. Veja como fica na sua DM</Text>
      <Button title="Mandar só para mim" variant="secondary" loading={busy === 'test'} disabled={textProblem(draft.text) !== null || stuck} onPress={onTest} />
      <TestStatus draft={draft} />
      <AudiencePicker audience={draft.audience} accounts={accounts} picked={draft.picked} onAudience={setAudience} onPick={pick} onUnpick={unpick} />
      {blocker ? <Text style={styles.hint}>{blocker}</Text> : null}
      <Button title={sendLabel(draft, accounts)} loading={busy === 'send'} disabled={blocker !== null || stuck || accounts === null} onPress={onSend} />
    </>
  )
}

const styles = StyleSheet.create({
  step: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600' },
  hint: { color: colors.textMuted, fontSize: fontSize.sm },
  good: { color: colors.textPositive, fontSize: fontSize.sm },
  warning: { color: colors.textWarning, fontSize: fontSize.sm }
})
