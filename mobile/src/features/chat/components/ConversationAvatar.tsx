import { StyleSheet, View } from 'react-native'
import { Avatar } from '../../../shared/ui/Avatar'
import { PresenceDot } from '../../friends/components/PresenceDot'
import type { PresenceStatus } from '../../friends/lib/presenceStatus'

interface ConversationAvatarProps {
  name: string
  uri?: string | null
  decorationUrl?: string | null
  /** Sem ele (no grupo) não há bolinha. */
  status?: PresenceStatus
  /** Cor do fundo onde a foto está: a do recorte da bolinha. */
  cutout?: string
}

/** Foto pequena com a bolinha de status: no topo da DM e na lista de membros do grupo. */
export function ConversationAvatar({ name, uri, decorationUrl, status, cutout }: ConversationAvatarProps) {
  return (
    <View>
      <Avatar name={name} uri={uri} size={32} decorationUrl={decorationUrl} />
      {status ? (
        <View style={styles.dot}>
          <PresenceDot status={status} cutout={cutout} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  dot: { position: 'absolute', right: -3, bottom: -3 }
})
