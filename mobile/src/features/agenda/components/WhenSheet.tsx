import { useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { dateField, maskDate, maskTime, parseFields, timeField, whenError, whenLabel, type QuickTime } from '../lib/quickTimes'

interface WhenSheetProps {
  title: string
  times: (now: Date) => QuickTime[]
  maxDays: number
  /** Texto do botão da data livre. */
  confirmLabel: string
  busy: boolean
  onPick: (at: Date) => void
  onClose: () => void
  /** O que vai em cima dos horários (a mensagem, o lembrete que já existe). */
  children?: ReactNode
}

/** Folha para escolher quando: os atalhos (um toque confirma) e a data e hora digitadas, no relógio do aparelho. */
export function WhenSheet({ title, times, maxDays, confirmLabel, busy, onPick, onClose, children }: WhenSheetProps) {
  const [now] = useState(() => new Date())
  // Começa em daqui a 1 hora (perto da meia-noite, já no dia seguinte).
  const [date, setDate] = useState(() => dateField(new Date(now.getTime() + 3_600_000)))
  const [time, setTime] = useState(() => timeField(new Date(now.getTime() + 3_600_000)))
  const [error, setError] = useState<string | null>(null)

  // "Em 20 minutos" conta do toque, não de quando a folha abriu.
  const quick = (t: QuickTime): void => onPick(times(new Date()).find((o) => o.id === t.id)?.at ?? t.at)
  const custom = (): void => {
    const iso = parseFields(date, time)
    const problem = iso ? whenError(iso, new Date(), maxDays) : 'Confira a data e a hora.'
    setError(problem)
    if (iso && !problem) onPick(new Date(iso))
  }

  return (
    <ModalSheet title={title} onClose={busy ? undefined : onClose}>
      {children}
      <View style={styles.list}>
        {times(now).map((t) => (
          <Pressable
            key={t.id}
            accessibilityRole="button"
            accessibilityLabel={`${t.label}, ${whenLabel(t.at, now)}`}
            accessibilityState={{ disabled: busy }}
            disabled={busy}
            onPress={() => quick(t)}
            style={({ pressed }) => [styles.option, pressed && styles.pressed]}
          >
            <Text style={styles.label}>{t.label}</Text>
            <Text style={styles.when}>{whenLabel(t.at, now)}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.fields}>
        <View style={styles.date}>
          <Input label="Data" value={date} onChangeText={(v) => setDate(maskDate(v))} keyboardType="number-pad" placeholder="DD/MM/AAAA" maxLength={10} />
        </View>
        <View style={styles.time}>
          <Input label="Hora" value={time} onChangeText={(v) => setTime(maskTime(v))} keyboardType="number-pad" placeholder="HH:MM" maxLength={5} />
        </View>
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <Button title={confirmLabel} loading={busy} onPress={custom} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.xs },
  option: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput },
  pressed: { backgroundColor: colors.bgAccent },
  label: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '500' },
  when: { color: colors.textMuted, fontSize: fontSize.xs },
  fields: { flexDirection: 'row', gap: spacing.md },
  date: { flex: 3 },
  time: { flex: 2 },
  error: { color: colors.textDanger, fontSize: fontSize.sm }
})
