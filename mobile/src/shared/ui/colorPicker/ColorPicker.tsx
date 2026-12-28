import { useState } from 'react'
import { StyleSheet, TextInput, View, type AccessibilityActionEvent } from 'react-native'
import { areaFromPoint, hexToHsv, hsvToHex, hueFromPoint, parseHexInput, percent, type Hsv } from '../../lib/hsv'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../theme/tokens'
import { DragPad } from '../DragPad'

// O seletor de cor do desktop (shared/ui/colorPicker) para o toque: área de saturação e brilho, barra de matiz e código.

/** Brilho de baixo para cima e saturação da esquerda para a direita, sobre o matiz. */
const AREA_SHADES = 'linear-gradient(to top, #000000, rgba(0, 0, 0, 0)), linear-gradient(to right, #ffffff, rgba(255, 255, 255, 0))'
/** O círculo de matizes aberto numa barra. */
const HUES = 'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)'
const ACTIONS = [{ name: 'increment' }, { name: 'decrement' }]
const DOT = 24

const signOf = ({ nativeEvent }: AccessibilityActionEvent): number => (nativeEvent.actionName === 'increment' ? 1 : -1)
const pureHue = (h: number): string => hsvToHex({ h, s: 1, v: 1 })

interface PartProps {
  hsv: Hsv
  label: string
  onChange: (next: Hsv) => void
}

function ColorArea({ hsv, label, onChange }: PartProps) {
  // No leitor de tela o arrastar não existe: aumentar e diminuir mexem no brilho.
  const stepValue = (e: AccessibilityActionEvent): void => onChange({ ...hsv, v: Math.min(1, Math.max(0, hsv.v + signOf(e) * 0.1)) })
  return (
    <DragPad
      onPoint={(x, y) => onChange({ ...hsv, ...areaFromPoint(x, y) })}
      accessibilityRole="adjustable"
      accessibilityLabel={`${label}: saturação e brilho`}
      accessibilityValue={{ text: `Saturação ${percent(hsv.s)}, brilho ${percent(hsv.v)}` }}
      accessibilityActions={ACTIONS}
      onAccessibilityAction={stepValue}
      style={[styles.area, { backgroundColor: pureHue(hsv.h), backgroundImage: AREA_SHADES }]}
    >
      <View style={[styles.dot, { left: percent(hsv.s) as `${number}%`, top: percent(1 - hsv.v) as `${number}%`, backgroundColor: hsvToHex(hsv) }]} />
    </DragPad>
  )
}

function HueBar({ hsv, label, onChange }: PartProps) {
  const hue = Math.round(hsv.h)
  return (
    <DragPad
      onPoint={(x) => onChange({ ...hsv, h: hueFromPoint(x) })}
      accessibilityRole="adjustable"
      accessibilityLabel={`${label}: matiz`}
      accessibilityValue={{ min: 0, max: 359, now: hue, text: `${hue} graus` }}
      accessibilityActions={ACTIONS}
      onAccessibilityAction={(e) => onChange({ ...hsv, h: (hue + signOf(e) * 10 + 360) % 360 })}
      style={styles.hue}
    >
      <View style={[styles.hueTrack, { backgroundImage: HUES }]} />
      <View style={[styles.dot, styles.hueDot, { left: `${(hue / 359) * 100}%`, backgroundColor: pureHue(hue) }]} />
    </DragPad>
  )
}

/** O código da cor: aceita `abc` e `#AABBCC`; ao sair do campo, o texto volta à cor em uso. */
function HexField({ value, label, onChange }: { value: string; label: string; onChange: (hex: string) => void }) {
  const [typed, setTyped] = useState<string | null>(null)
  const change = (text: string): void => {
    setTyped(text)
    const hex = parseHexInput(text)
    if (hex && hex !== value) onChange(hex)
  }
  const invalid = typed !== null && parseHexInput(typed) === null
  return (
    <TextInput
      accessibilityLabel={`${label}: código HEX`}
      value={typed ?? value}
      onChangeText={change}
      onBlur={() => setTyped(null)}
      autoCapitalize="none"
      autoCorrect={false}
      maxLength={16}
      style={[styles.hex, invalid && styles.invalid]}
    />
  )
}

/** Escolher qualquer cor com o dedo ou pelo código; `value` e `onChange` em `#rrggbb`. */
export function ColorPicker({ value, label, onChange }: { value: string; label: string; onChange: (hex: string) => void }) {
  const hex = parseHexInput(value) ?? '#000000'
  // O HSV fica guardado: no cinza e no preto o matiz não sai do código, e a barra não pode pular.
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(hex))
  const current = hsvToHex(hsv) === hex ? hsv : hexToHsv(hex)
  const change = (next: Hsv): void => {
    setHsv(next)
    const nextHex = hsvToHex(next)
    if (nextHex !== hex) onChange(nextHex)
  }
  return (
    <View style={styles.picker}>
      <ColorArea hsv={current} label={label} onChange={change} />
      <HueBar hsv={current} label={label} onChange={change} />
      <View style={styles.row}>
        <View style={[styles.swatch, { backgroundColor: hex }]} />
        <HexField value={hex} label={label} onChange={onChange} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  picker: { width: '100%', maxWidth: 420, gap: spacing.md },
  area: { height: 160, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  dot: { position: 'absolute', width: DOT, height: DOT, marginLeft: -DOT / 2, marginTop: -DOT / 2, borderRadius: DOT / 2, borderWidth: 2, borderColor: colors.white, boxShadow: '0 1px 4px rgba(0, 0, 0, 0.5)' },
  hue: { height: MIN_TOUCH },
  hueTrack: { position: 'absolute', left: 0, right: 0, top: (MIN_TOUCH - DOT) / 2, height: DOT, borderRadius: DOT / 2, borderWidth: 1, borderColor: colors.borderSubtle },
  hueDot: { top: '50%' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  hex: { flex: 1, minHeight: MIN_TOUCH, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md, paddingHorizontal: spacing.md },
  invalid: { borderColor: colors.red }
})
