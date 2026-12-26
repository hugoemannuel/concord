import { Canvas, Circle, Path } from '@shopify/react-native-skia'
import { useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native'
import { MIN_TOUCH, night } from '../../../shared/theme/tokens'

const EYE = 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z'

/** Olho (aberto ou riscado) desenhado no Skia, como os ícones do app. */
function EyeGlyph({ off }: { off: boolean }) {
  return (
    <Canvas style={styles.eye}>
      <Path path={EYE} color={night.soft} style="stroke" strokeWidth={2} />
      <Circle cx={12} cy={12} r={3} color={night.soft} />
      {off ? <Path path="M4 4l16 16" color={night.soft} style="stroke" strokeWidth={2} strokeCap="round" /> : null}
    </Canvas>
  )
}

interface NightFieldProps extends TextInputProps {
  label: string
  error?: string | null
  /** Marca o campo como errado sem texto próprio (o aviso fica no cartão). */
  invalid?: boolean
  help?: string
  /** Senha com o olho de mostrar/esconder. */
  reveal?: boolean
  /** Texto fixo antes do valor (ex.: "@"). */
  prefix?: string
  /** Embaixo do campo, antes da ajuda (ex.: força da senha). */
  below?: React.ReactNode
}

/** Campo das telas de conta: rótulo, ajuda e erro embaixo, olho na senha. */
export function NightField({ label, error, invalid = false, help, reveal = false, prefix, below, ...input }: NightFieldProps) {
  const [shown, setShown] = useState(false)
  const bad = Boolean(error) || invalid
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, bad && styles.boxBad]}>
        {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={night.faint}
          secureTextEntry={reveal && !shown}
          {...input}
          style={styles.input}
        />
        {reveal ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shown ? 'Esconder senha' : 'Mostrar senha'}
            onPress={() => setShown((v) => !v)}
            style={styles.eyeButton}
          >
            <EyeGlyph off={shown} />
          </Pressable>
        ) : null}
      </View>
      {below}
      <FieldNote error={error} help={help} />
    </View>
  )
}

function FieldNote({ error, help }: { error?: string | null; help?: string }) {
  if (error) {
    return (
      <Text accessibilityRole="alert" style={styles.error}>
        {error}
      </Text>
    )
  }
  return help ? <Text style={styles.help}>{help}</Text> : null
}

type ButtonKind = 'lamp' | 'outline' | 'filled' | 'quiet'

interface NightButtonProps {
  title: string
  onPress: () => void
  kind?: ButtonKind
  loading?: boolean
  disabled?: boolean
}

/** Botão das telas de conta: "aceso" (o de brinquedo da landing), contorno, cheio ou discreto. */
export function NightButton({ title, onPress, kind = 'lamp', loading = false, disabled = false }: NightButtonProps) {
  const inactive = disabled || loading
  const lamp = kind === 'lamp'
  return (
    <View style={[lamp && styles.toyWrap, inactive && styles.inactive]}>
      {/* A sombra sólida fica atrás, deslocada; o botão desce sobre ela ao tocar. */}
      {lamp ? <View style={styles.toyShadow} /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ disabled: inactive, busy: loading }}
        disabled={inactive}
        onPress={onPress}
        style={({ pressed }) => [styles.button, BUTTON[kind], pressed && lamp && styles.pressed]}
      >
        {loading ? <ActivityIndicator color={night.ink} /> : <Text style={[styles.buttonText, TEXT[kind]]}>{title}</Text>}
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { color: night.soft, fontSize: 14, fontWeight: '600' },
  box: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: night.line,
    backgroundColor: night.input,
    paddingHorizontal: 14
  },
  boxBad: { borderColor: night.dangerLine },
  prefix: { color: night.muted, fontSize: 16, fontWeight: '600', marginRight: 2 },
  input: { flex: 1, minHeight: 48, color: night.text, fontSize: 16, padding: 0 },
  eyeButton: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  eye: { width: 24, height: 24 },
  error: { color: night.danger, fontSize: 14 },
  help: { color: night.muted, fontSize: 14 },
  button: { minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  toyWrap: { marginRight: 4, marginBottom: 4 },
  toyShadow: { position: 'absolute', top: 4, left: 4, right: -4, bottom: -4, borderRadius: 12, backgroundColor: night.shadow },
  buttonText: { fontSize: 16, fontWeight: '700' },
  pressed: { transform: [{ translateX: 2 }, { translateY: 2 }] },
  inactive: { opacity: 0.6 }
})

const BUTTON = StyleSheet.create({
  lamp: { backgroundColor: night.light, borderWidth: 2, borderColor: night.shadow },
  outline: { borderWidth: 2, borderColor: night.line },
  filled: { borderWidth: 2, borderColor: night.frame, backgroundColor: night.frame },
  quiet: { minHeight: MIN_TOUCH }
})

const TEXT = StyleSheet.create({
  lamp: { color: night.ink },
  outline: { color: night.text },
  filled: { color: night.ink },
  quiet: { color: night.light, textDecorationLine: 'underline', fontSize: 14 }
})
