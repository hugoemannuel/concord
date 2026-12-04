import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { API_BASE_URL } from '../../../shared/lib/config'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { useNow } from '../../disappearing/hooks/useNow'
import type { Poll, PollAnswer } from '../api/messages'
import { pollImageSrc } from '../lib/pollImage'
import { isPollClosed, pollHint, pollPercent, pollTimeLeft, pollWinners, votesLabel } from '../lib/polls'

interface PollCardProps {
  poll: Poll
  /** Autor ou moderação: pode encerrar. */
  canEnd: boolean
  onVote: (answerIds: number[]) => Promise<void>
  onEnd: () => Promise<void>
}

function AnswerMedia({ answer }: { answer: PollAnswer }) {
  if (answer.emoji) return <Text style={styles.emoji}>{answer.emoji}</Text>
  const src = pollImageSrc(answer.image_url, API_BASE_URL)
  return src ? <Image source={{ uri: src }} style={styles.answerImage} /> : null
}

interface RowProps {
  answer: PollAnswer
  percent: number
  selected: boolean
  winner: boolean
  showResults: boolean
  multiselect: boolean
  disabled: boolean
  onToggle: () => void
}

/** Como o leitor de tela lê a resposta: escolha (caixinha/bolinha) ou o resultado com a contagem. */
function answerA11y({ answer, percent, selected, showResults, multiselect, disabled }: RowProps) {
  if (showResults) return { label: `${answer.text}: ${percent}%, ${votesLabel(answer.count)}${answer.me_voted ? ', seu voto' : ''}` }
  return { role: multiselect ? ('checkbox' as const) : ('radio' as const), state: { checked: selected, disabled }, label: answer.text }
}

/** Fim da linha: o % (com o check do meu voto) ou a caixinha/bolinha de escolher. */
function AnswerTail({ answer, percent, selected, showResults, multiselect }: RowProps) {
  if (showResults) {
    return (
      <View style={styles.result}>
        {answer.me_voted ? <Ionicons name="checkmark-circle" size={16} color={colors.textBrand} /> : null}
        <Text style={styles.percent}>{percent}%</Text>
      </View>
    )
  }
  return (
    <View style={[styles.box, multiselect ? styles.square : styles.round, selected && styles.boxOn]}>
      {selected ? <Ionicons name="checkmark" size={12} color={colors.white} /> : null}
    </View>
  )
}

/** Uma resposta: escolher (caixinha/bolinha) ou ver o resultado (barra e %), como no desktop. */
function AnswerRow(props: RowProps) {
  const { answer, percent, selected, winner, showResults, disabled, onToggle } = props
  const a11y = answerA11y(props)
  return (
    <Pressable
      accessibilityRole={a11y.role}
      accessibilityState={a11y.state}
      accessibilityLabel={a11y.label}
      disabled={disabled}
      onPress={onToggle}
      style={[styles.row, selected && styles.rowSelected, showResults && answer.me_voted && styles.rowMine]}
    >
      {showResults ? <View style={[styles.bar, winner && styles.barWinner, { width: `${percent}%` }]} /> : null}
      <AnswerMedia answer={answer} />
      <Text style={styles.answerText}>{answer.text}</Text>
      <AnswerTail {...props} />
    </Pressable>
  )
}

function FooterLink({ label, onPress, disabled, danger }: { label: string; onPress: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={styles.link}>
      <Text style={[styles.linkText, danger && styles.linkDanger, disabled && styles.off]}>{label}</Text>
    </Pressable>
  )
}

/** Enquete da mensagem: votar, espiar o resultado, tirar o voto e (autor ou moderação) encerrar. */
export function PollCard({ poll, canEnd, onVote, onEnd }: PollCardProps) {
  const now = useNow(30_000)
  const closed = isPollClosed(poll, now)
  const hasVoted = poll.answers.some((a) => a.me_voted)
  const [selected, setSelected] = useState<number[]>([])
  const [peek, setPeek] = useState(false)
  const [busy, setBusy] = useState(false)
  const showResults = closed || hasVoted || peek
  const winners = closed ? pollWinners(poll) : []
  const open = !closed

  const toggle = (id: number): void =>
    setSelected((cur) => (poll.allow_multiselect ? (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]) : cur[0] === id ? [] : [id]))

  const run = async (action: () => Promise<void>, fallback: string): Promise<void> => {
    if (busy) return
    setBusy(true)
    try {
      await action()
    } catch {
      showToast(fallback, 'error')
    } finally {
      setBusy(false)
    }
  }
  const vote = () =>
    run(async () => {
      await onVote(selected)
      setSelected([])
      setPeek(false)
    }, 'Falha ao votar.')

  return (
    <View style={styles.card}>
      <Text style={styles.question}>{poll.question}</Text>
      <Text style={styles.hint}>{pollHint(closed, poll.allow_multiselect)}</Text>
      <View style={styles.answers}>
        {poll.answers.map((a) => (
          <AnswerRow
            key={a.answer_id}
            answer={a}
            percent={pollPercent(a.count, poll.total_voters)}
            selected={selected.includes(a.answer_id)}
            winner={winners.includes(a.answer_id)}
            showResults={showResults}
            multiselect={poll.allow_multiselect}
            disabled={showResults || busy}
            onToggle={() => toggle(a.answer_id)}
          />
        ))}
      </View>
      <View style={styles.footer}>
        <View style={styles.meta}>
          <Ionicons name="stats-chart" size={13} color={colors.textMuted} />
          <Text style={styles.metaText}>
            {votesLabel(poll.total_voters)} · {pollTimeLeft(poll, now)}
          </Text>
        </View>
        <View style={styles.actions}>
          {open && !hasVoted ? <FooterLink label={peek ? 'Voltar a votar' : 'Mostrar resultados'} onPress={() => setPeek((v) => !v)} /> : null}
          {open && hasVoted ? <FooterLink label="Remover voto" disabled={busy} onPress={() => void run(() => onVote([]), 'Falha ao remover o voto.')} /> : null}
          {open && canEnd ? <FooterLink label="Encerrar enquete" danger disabled={busy} onPress={() => void run(onEnd, 'Falha ao encerrar a enquete.')} /> : null}
          {!showResults ? <Button title="Votar" disabled={busy || selected.length === 0} onPress={() => void vote()} /> : null}
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: { marginTop: spacing.xs, maxWidth: 448, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgInput },
  question: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  hint: { color: colors.textMuted, fontSize: fontSize.xs, marginTop: 2, marginBottom: spacing.md },
  answers: { gap: spacing.sm },
  row: {
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    overflow: 'hidden',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: 'rgba(255,255,255,0.04)'
  },
  rowSelected: { borderColor: colors.brand, backgroundColor: 'rgba(88,101,242,0.15)' },
  rowMine: { borderColor: 'rgba(88,101,242,0.6)' },
  bar: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: 'rgba(88,101,242,0.2)' },
  barWinner: { backgroundColor: 'rgba(69,163,102,0.25)' },
  emoji: { fontSize: 20, width: 24, textAlign: 'center' },
  answerImage: { width: 24, height: 24, borderRadius: 4 },
  answerText: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '500' },
  result: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  percent: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '600', fontVariant: ['tabular-nums'] },
  box: { width: 20, height: 20, borderWidth: 2, borderColor: colors.textFaint, alignItems: 'center', justifyContent: 'center' },
  round: { borderRadius: 10 },
  square: { borderRadius: 6 },
  boxOn: { borderColor: colors.brand, backgroundColor: colors.brand },
  footer: { marginTop: spacing.md, gap: spacing.sm },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { color: colors.textMuted, fontSize: fontSize.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.sm },
  link: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.sm },
  linkText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '600' },
  linkDanger: { color: colors.textDanger },
  off: { opacity: 0.5 }
})
