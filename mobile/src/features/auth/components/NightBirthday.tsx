import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { MIN_TOUCH, night } from '../../../shared/theme/tokens'
import { daysInMonth, MONTHS, type BirthdayValue } from '../../profile/lib/birthday'
import { NightField } from './NightControls'

const toNumber = (text: string): number | null => {
  const n = parseInt(text.replace(/\D/g, ''), 10)
  return Number.isNaN(n) ? null : n
}

/** Dia que não existe no mês escolhido vira o último dia do mês. */
const fit = (next: BirthdayValue): BirthdayValue => {
  const last = daysInMonth(next.month, next.year)
  return next.day && next.day > last ? { ...next, day: last } : next
}

/** Grade dos meses (abre ao tocar em "Mês"). */
function MonthGrid({ value, pick }: { value: number | null; pick: (month: number) => void }) {
  return (
    <View style={styles.months}>
      {MONTHS.map((name, i) => (
        <Pressable
          key={name}
          accessibilityRole="button"
          accessibilityState={{ selected: value === i + 1 }}
          onPress={() => pick(i + 1)}
          style={[styles.month, value === i + 1 && styles.monthOn]}
        >
          <Text style={[styles.monthText, value === i + 1 && styles.monthTextOn]}>{name.slice(0, 3)}</Text>
        </Pressable>
      ))}
    </View>
  )
}

/** Aniversário do cadastro (opcional): dia, mês e ano, no visual da noite. */
export function NightBirthday({ value, onChange }: { value: BirthdayValue; onChange: (next: BirthdayValue) => void }) {
  const [open, setOpen] = useState(false)
  const set = (patch: Partial<BirthdayValue>) => onChange(fit({ ...value, ...patch }))
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={styles.day}>
          <NightField
            label="Dia"
            value={value.day?.toString() ?? ''}
            keyboardType="number-pad"
            maxLength={2}
            onChangeText={(t) => set({ day: toNumber(t) })}
          />
        </View>
        <View style={styles.monthCol}>
          <Text style={styles.label}>Mês</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mês do aniversário"
            accessibilityState={{ expanded: open }}
            onPress={() => setOpen((o) => !o)}
            style={styles.select}
          >
            <Text style={styles.selectText}>{value.month ? MONTHS[value.month - 1] : 'Escolher'}</Text>
          </Pressable>
        </View>
        <View style={styles.year}>
          <NightField
            label="Ano"
            value={value.year?.toString() ?? ''}
            keyboardType="number-pad"
            maxLength={4}
            onChangeText={(t) => set({ year: toNumber(t) })}
          />
        </View>
      </View>
      {open ? (
        <MonthGrid
          value={value.month}
          pick={(month) => {
            set({ month })
            setOpen(false)
          }}
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  row: { flexDirection: 'row', gap: 10 },
  day: { width: 76 },
  monthCol: { flex: 1, gap: 6 },
  year: { width: 92 },
  label: { color: night.soft, fontSize: 14, fontWeight: '600' },
  select: {
    minHeight: 50,
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: night.line,
    backgroundColor: night.input,
    paddingHorizontal: 14
  },
  selectText: { color: night.text, fontSize: 16 },
  months: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  month: {
    minHeight: MIN_TOUCH,
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: night.lineSoft
  },
  monthOn: { backgroundColor: night.light, borderColor: night.light },
  monthText: { color: night.soft, fontSize: 14, fontWeight: '600' },
  monthTextOn: { color: night.ink }
})
