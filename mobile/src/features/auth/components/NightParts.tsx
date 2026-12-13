import { StyleSheet, Text, View } from 'react-native'
import { colors, night, strengthColors } from '../../../shared/theme/tokens'
import { avatarFor } from '../lib/authScene'

/** Título das telas de conta, com a faixa de luz sob uma palavra. */
export function NightTitle({ before, mark, after = '', sub }: { before: string; mark: string; after?: string; sub?: string }) {
  return (
    <View style={styles.titleBox}>
      <Text accessibilityRole="header" style={styles.title}>
        {before}
        <Text style={styles.mark}>{mark}</Text>
        {after}
      </Text>
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
    </View>
  )
}

const BANNER = {
  error: { box: { borderColor: night.dangerLine, backgroundColor: night.dangerBg }, color: night.danger },
  success: { box: { borderColor: night.successLine, backgroundColor: night.successBg }, color: night.success }
} as const

/** Aviso dentro da folha: erro (vermelho) ou sucesso (verde). */
export function NightBanner({ tone, message }: { tone: keyof typeof BANNER; message: string }) {
  const look = BANNER[tone]
  return (
    <View accessibilityRole="alert" style={[styles.banner, look.box]}>
      <Text style={[styles.bannerText, { color: look.color }]}>{message}</Text>
    </View>
  )
}

/** Barrinha da força da senha (não bloqueia nada). */
export function StrengthBar({ level, label }: { level: number; label: string }) {
  if (level === 0) return null
  const color = strengthColors[level]
  return (
    <View style={styles.strength} accessibilityLabel={`Força da senha: ${label}`}>
      <View style={styles.bars}>
        {[1, 2, 3, 4].map((i) => (
          <View key={i} style={[styles.bar, i <= level && { backgroundColor: color }]} />
        ))}
      </View>
      <Text style={[styles.strengthText, { color }]}>{label}</Text>
    </View>
  )
}

const STEPS = ['Você', 'Acesso', 'Seu dia']

/** Varal de luzinhas do cadastro: cada passo feito fica aceso. */
export function StepLights({ step }: { step: 1 | 2 | 3 }) {
  return (
    <View style={styles.steps} accessibilityLabel={`Passo ${step} de 3`}>
      {STEPS.map((label, i) => {
        const on = i + 1 <= step
        return (
          <View key={label} style={styles.stepItem}>
            <View style={[styles.bulb, on && styles.bulbOn]} />
            <Text style={[styles.stepText, i + 1 === step && styles.stepNow]}>{label}</Text>
          </View>
        )
      })}
    </View>
  )
}

/** Avatar provisório: a inicial do nome numa cor da landing. */
export function NightAvatar({ name, big = false }: { name: string; big?: boolean }) {
  const { initial, color } = avatarFor(name)
  return (
    <View style={[styles.avatar, big && styles.avatarBig, { backgroundColor: color }]}>
      <Text style={[styles.avatarText, big && styles.avatarTextBig]}>{initial}</Text>
    </View>
  )
}

/** Prévia ao vivo: como a pessoa vai aparecer numa mensagem do chat. */
export function ChatPreview({ name, username }: { name: string; username: string }) {
  return (
    <View style={styles.previewBox}>
      <Text style={styles.previewLabel}>Assim você aparece no chat</Text>
      <View style={styles.preview}>
        <NightAvatar name={name} />
        <View style={styles.previewBody}>
          <Text style={styles.previewName} numberOfLines={1}>
            {name.trim() || 'Seu nome'} <Text style={styles.previewMeta}>@{(username.trim() || 'usuario').toLowerCase()}</Text>
          </Text>
          <Text style={styles.previewMsg}>cheguei, gente!</Text>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  titleBox: { gap: 6 },
  title: { color: night.text, fontSize: 24, fontWeight: '800', letterSpacing: -0.4 },
  mark: { backgroundColor: night.mark },
  sub: { color: night.soft, fontSize: 15, lineHeight: 21 },
  banner: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10 },
  bannerText: { fontSize: 14, lineHeight: 20 },
  strength: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bars: { flex: 1, flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: night.lineSoft },
  strengthText: { width: 72, textAlign: 'right', fontSize: 14, fontWeight: '700' },
  steps: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  stepItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bulb: { width: 13, height: 13, borderRadius: 7, backgroundColor: night.bulbOff },
  bulbOn: { backgroundColor: night.light, shadowColor: night.light, shadowOpacity: 0.8, shadowRadius: 8, elevation: 4 },
  stepText: { color: night.faint, fontSize: 14, fontWeight: '600' },
  stepNow: { color: night.text },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatarBig: { width: 88, height: 88, borderRadius: 44, borderWidth: 4, borderColor: night.light },
  avatarText: { color: colors.white, fontSize: 18, fontWeight: '700' },
  avatarTextBig: { fontSize: 36 },
  previewBox: { gap: 8 },
  previewLabel: { color: night.soft, fontSize: 14, fontWeight: '600' },
  preview: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: night.lineSoft,
    backgroundColor: night.sky
  },
  previewBody: { flex: 1, gap: 2 },
  previewName: { color: night.text, fontSize: 16, fontWeight: '700' },
  previewMeta: { color: night.faint, fontSize: 13, fontWeight: '400' },
  previewMsg: { color: night.soft, fontSize: 16 }
})
