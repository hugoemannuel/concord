import { useEffect } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { colors } from '../../../shared/theme/tokens'
import { useServersStore } from '../../servers/store/serversStore'
import { useVisit } from '../hooks/useGuestVisits'
import { visitPageTarget } from '../lib/guestVisits'
import { useGuestVisitsStore } from '../store/guestVisitsStore'
import type { GuestMedia } from './GuestStage'
import { GuestVisitView } from './GuestVisitView'

interface GuestVisitScreenProps {
  serverId: string
  media: GuestMedia
  onBack: () => void
  /** Sou membro (ou acabei de virar): abre o servidor. */
  onOpenServer: (serverId: string) => void
  /** A visita acabou ou não existe. */
  onHome: () => void
}

/** /visitas/<servidor>: a visita de quem tem conta; quem é membro vai para o servidor, e sem visita volta ao Início. */
export function GuestVisitScreen({ serverId, media, onBack, onOpenServer, onHome }: GuestVisitScreenProps) {
  const visit = useVisit(serverId)
  const loaded = useGuestVisitsStore((s) => s.loaded)
  const justJoined = useGuestVisitsStore((s) => s.joined.includes(serverId))
  const inList = useServersStore((s) => s.servers.some((server) => server.id === serverId))
  const target = visitPageTarget({ member: inList || justJoined, hasVisit: visit !== null, loaded })

  useEffect(() => {
    if (target === 'server') onOpenServer(serverId)
    if (target === 'home') onHome()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, serverId])

  if (target === 'visit' && visit) return <GuestVisitView visit={visit} media={media} onBack={onBack} />
  return (
    <View style={styles.wait}>
      <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} size="large" />
    </View>
  )
}

const styles = StyleSheet.create({ wait: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgApp } })
