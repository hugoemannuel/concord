import { useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { hexToHsv, hsvToHex, parseHexInput, type Hsv } from '../../lib/hsv'
import { createThrottle } from '../../lib/throttle'
import { colors, MIN_TOUCH, radius, spacing } from '../../theme/tokens'
import { ColorArea } from './ColorArea'
import { HexField } from './HexField'
import { HueSlider } from './HueSlider'

/** De quanto em quanto tempo a cor sai do seletor enquanto o dedo arrasta: a prévia do cartão é pesada. */
const DELIVER_MS = 80

interface ColorPickerProps {
  value: string
  /** O que está sendo escolhido ("Cor do banner"): prefixo dos nomes para o leitor de tela. */
  label: string
  onChange: (hex: string) => void
}

/** Entrega as cores no ritmo do DELIVER_MS, sempre para o `onChange` mais novo, e solta o relógio ao desmontar. */
function useDelivery(onChange: (hex: string) => void) {
  const latest = useRef(onChange)
  useEffect(() => {
    latest.current = onChange
  })
  const [delivery] = useState(() => createThrottle<string>((hex) => latest.current(hex), DELIVER_MS))
  useEffect(() => () => delivery.cancel(), [delivery])
  return delivery
}

/** Seletor de cor livre: área de saturação e brilho, barra de matiz e código; `value` e `onChange` em `#rrggbb`. */
export function ColorPicker({ value, label, onChange }: ColorPickerProps) {
  const hex = parseHexInput(value) ?? '#000000'
  // O HSV fica guardado: no cinza e no preto o matiz não sai do hex, e a barra não pode pular.
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(hex))
  const [seen, setSeen] = useState(hex)
  const delivery = useDelivery(onChange)
  if (hex !== seen) {
    setSeen(hex)
    if (hsvToHex(hsv) !== hex) setHsv(hexToHsv(hex))
  }
  const change = (next: Hsv): void => {
    setHsv(next)
    delivery.push(hsvToHex(next))
  }
  return (
    <View style={styles.picker}>
      <ColorArea hsv={hsv} label={label} onChange={change} onEnd={delivery.flush} />
      <HueSlider hue={hsv.h} label={label} onChange={(h) => change({ ...hsv, h })} onEnd={delivery.flush} />
      <View style={styles.row}>
        <View style={[styles.sample, { backgroundColor: hsvToHex(hsv) }]} />
        <HexField value={hex} label={label} onChange={onChange} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  picker: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sample: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal }
})
