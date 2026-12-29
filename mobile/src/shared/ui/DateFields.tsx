import { useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { dateTextOf, isoDateOf, isTime, maskDate, maskTime } from '../lib/dateText'
import { spacing } from '../theme/tokens'
import { Input } from './Input'

interface FieldProps {
  label: string
  /** "AAAA-MM-DD" (DateField) ou "AAAA-MM-DDTHH:mm" (DateTimeField); '' = incompleto. */
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}

/** Um dia, digitado com o teclado numérico. */
export function DateField({ label, value, onChange, disabled = false }: FieldProps) {
  const [text, setText] = useState(dateTextOf(value))
  const type = (typed: string): void => {
    const next = maskDate(typed)
    setText(next)
    onChange(isoDateOf(next))
  }
  return <Input label={label} value={text} onChangeText={type} editable={!disabled} placeholder="DD/MM/AAAA" keyboardType="number-pad" maxLength={10} />
}

/** Dia e hora lado a lado (um embaixo do outro com letra grande); só devolve um valor quando os dois estão certos. */
export function DateTimeField({ label, value, onChange, disabled = false }: FieldProps) {
  const [day, setDay] = useState(value.slice(0, 10))
  const [time, setTime] = useState(value.slice(11, 16))
  const { fontScale } = useWindowDimensions()
  const emit = (nextDay: string, nextTime: string): void => {
    setDay(nextDay)
    setTime(nextTime)
    onChange(nextDay && isTime(nextTime) ? `${nextDay}T${nextTime}` : '')
  }
  return (
    <View style={styles.row}>
      <View style={[styles.day, { flexBasis: 140 * fontScale }]}>
        <DateField label={label} value={day} onChange={(next) => emit(next, time)} disabled={disabled} />
      </View>
      <View style={[styles.time, { flexBasis: 90 * fontScale }]}>
        <Input label="Hora" value={time} onChangeText={(typed) => emit(day, maskTime(typed))} editable={!disabled} placeholder="HH:MM" keyboardType="number-pad" maxLength={5} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  day: { flexGrow: 3, minWidth: 0 },
  time: { flexGrow: 2, minWidth: 0 }
})
