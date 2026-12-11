import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { useNow } from '../../disappearing/hooks/useNow'
import { useXpEventSync } from '../hooks/useXpEventSync'
import { formatRemaining, isLive, multiplierLabel, xpEventName, type XpEvent } from '../lib/xpEvents'
import { useXpEventStore } from '../store/xpEventStore'
import { XP_EVENT_ICONS } from './xpEventIcons'
import { XpNextEventBanner } from './XpNextEventBanner'

/** Ícone, nome, multiplicador e quanto falta; no celular estreito o nome encolhe e o resto fica inteiro. */
function BannerView({ event, now }: { event: XpEvent; now: number }) {
  const name = xpEventName(event)
  const multiplier = `${multiplierLabel(event.percent)} XP`
  const remaining = formatRemaining(Date.parse(event.ends_at) - now)
  return (
    <View accessible accessibilityLabel={`Evento de XP ativo: ${name}, ${multiplier}, termina em ${remaining}`} style={styles.banner}>
      <Ionicons name={XP_EVENT_ICONS[event.kind]} size={16} color={colors.textBrand} />
      <Text numberOfLines={1} style={styles.name}>
        {name}
      </Text>
      <Text style={styles.pill}>{multiplier}</Text>
      <Ionicons name="time-outline" size={12} color={colors.textMuted} />
      <Text style={styles.remaining}>{remaining}</Text>
    </View>
  )
}

/**
 * Anda de segundo em segundo: evento valendo mostra a faixa com a contagem; senão, o próximo.
 * O próximo que começa vira a faixa do ativo sozinho (o aviso ao vivo só confirma).
 */
function BannerSwitch({ active, next }: { active: XpEvent | null; next: XpEvent | null }) {
  const now = useNow(1000)
  const live = [active, next].find((e): e is XpEvent => isLive(e, now))
  if (live) return <BannerView event={live} now={now} />
  if (next && now < Date.parse(next.starts_at)) return <XpNextEventBanner event={next} />
  return null
}

/** Faixa do evento de XP no topo do app: o que vale agora ou, sem ele, o próximo, como no desktop. */
export function XpEventBanner() {
  useXpEventSync()
  const active = useXpEventStore((s) => s.active)
  const next = useXpEventStore((s) => s.next)
  return active || next ? <BannerSwitch active={active} next={next} /> : null
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    backgroundColor: colors.bgSurface
  },
  name: { flex: 1, minWidth: 0, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  pill: { overflow: 'hidden', paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.brand, color: colors.white, fontSize: fontSize.xs, fontWeight: '700' },
  remaining: { color: colors.textMuted, fontSize: fontSize.sm, fontVariant: ['tabular-nums'] }
})
