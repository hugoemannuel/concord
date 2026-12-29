import { useEffect, useState } from 'react'
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native'
import { colors, darkColors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import { useCallSessionStore } from '../../../call/store/callSessionStore'
import { getScreenPreview } from '../../api/screenPreview'
import { needsLeaveConfirm } from '../../lib/live/liveTarget'
import { pollScreenPreview } from '../../lib/live/previewPoll'
import { watchLive, type WatchRequest } from '../../lib/live/watchLive'
import { LiveBadge } from './LiveBadge'

function useScreenPreview(callId: string, userId: string): { src: string | null; ended: boolean } {
  const [src, setSrc] = useState<string | null>(null)
  const [ended, setEnded] = useState(false)
  useEffect(
    () =>
      pollScreenPreview({
        fetch: () => getScreenPreview(callId, userId),
        onImage: (image) => setSrc(`data:image/jpeg;base64,${image}`),
        onEnded: () => setEnded(true)
      }),
    [callId, userId]
  )
  return { src, ended }
}

function Frame({ src, ended, name }: { src: string | null; ended: boolean; name: string }) {
  if (src) return <Image source={{ uri: src }} accessible accessibilityRole="image" accessibilityLabel={`Prévia da transmissão de ${name}`} resizeMode="contain" fadeDuration={0} style={styles.image} />
  if (ended) return <Text style={styles.ended}>Transmissão encerrada</Text>
  return <ActivityIndicator accessibilityLabel="Carregando prévia…" color={colors.white} />
}

interface LivePreviewProps extends WatchRequest {
  name: string
  /** Abre a tela da chamada. */
  onOpenCall: () => void
}

/** Transmitindo agora: a prévia da live no perfil, com "Entrar na transmissão" (pergunta antes de sair de outra chamada). */
export function LivePreview({ name, onOpenCall, ...request }: LivePreviewProps) {
  const { src, ended } = useScreenPreview(request.target.callId, request.userId)
  const [asking, setAsking] = useState(false)
  const [entering, setEntering] = useState(false)
  const enter = (): void => {
    setEntering(true)
    void watchLive(request, onOpenCall).finally(() => setEntering(false))
  }
  const press = (): void => (needsLeaveConfirm(useCallSessionStore.getState(), request.target) ? setAsking(true) : enter())
  return (
    <View style={styles.box}>
      <View style={styles.frame}>
        <Frame src={src} ended={ended} name={name} />
        <View style={styles.badge}>
          <LiveBadge />
        </View>
      </View>
      <View style={styles.action}>
        <Button title="Entrar na transmissão" onPress={press} disabled={ended || entering} />
      </View>
      {asking ? (
        <ConfirmSheet
          title="Sair da chamada atual?"
          confirmLabel="Entrar na transmissão"
          tone="primary"
          onClose={() => setAsking(false)}
          onConfirm={async () => enter()}
        >
          Para assistir à transmissão de <Text style={styles.strong}>{name}</Text>, você sai da chamada em que está e entra em <Text style={styles.strong}>{request.channel.name}</Text>.
        </ConfirmSheet>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.3)' },
  frame: { width: '100%', aspectRatio: 16 / 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#000000' },
  image: { width: '100%', height: '100%' },
  ended: { color: darkColors.textSecondary, fontSize: fontSize.xs },
  badge: { position: 'absolute', left: spacing.sm, top: spacing.sm },
  action: { padding: spacing.sm },
  strong: { color: colors.textStrong, fontWeight: '700' }
})
