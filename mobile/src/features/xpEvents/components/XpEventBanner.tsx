import { Ionicons } from '@expo/vector-icons'
import type { ComponentProps } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { useNow } from '../../disappearing/hooks/useNow'
import { useXpEventSync } from '../hooks/useXpEventSync'
import { formatRemaining, isLive, multiplierLabel, xpEventName, type XpEvent, type XpEventKind } from '../lib/xpEvents'
import { useXpEventStore } from '../store/xpEventStore'

const ICONS: Record<XpEventKind, ComponentProps<typeof Ionicons>['name']> = {
  weekend: 'flame',
  happy_hour: 'flash',
  madrugada: 'moon',
  feriado: 'flag',
  surpresa: 'dice',
  maratona: 'trophy'
}

/** Ícone, nome, multiplicador e quanto falta; no celular estreito o nome encolhe e o resto fica inteiro. */
function BannerView({ event, now }: { event: XpEvent; now: number }) {
  const name = xpEventName(event)
  const multiplier = `${multiplierLabel(event.percent)} XP`
  const remaining = formatRemaining(Date.parse(event.ends_at) - now)
  return (
    <View accessible accessibilityLabel={`Evento de XP ativo: ${name}, ${multiplier}, termina em ${remaining}`} style={styles.banner}>
      <Ionicons name={ICONS[event.kind]} size={16} color={colors.textBrand} />
      <Text numberOfLines={1} style={styles.name}>
        {name}
      </Text>
      <Text style={styles.pill}>{multiplier}</Text>
      <Ionicons name="time-outline" size={12} color={colors.textMuted} />
      <Text style={styles.remaining}>{remaining}</Text>
    </View>
  )
}

/** A contagem anda de segundo em segundo; acabou o tempo, a faixa some (mesmo antes do aviso de fim). */
function LiveBanner({ event }: { event: XpEvent }) {
  const now = useNow(1000)
  return isLive(event, now) ? <BannerView event={event} now={now} /> : null
}

/** Faixa do evento de XP (Double XP) no topo do app enquanto ele vale, como no desktop. */
export function XpEventBanner() {
  useXpEventSync()
  const active = useXpEventStore((s) => s.active)
  return active ? <LiveBanner event={active} /> : null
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
