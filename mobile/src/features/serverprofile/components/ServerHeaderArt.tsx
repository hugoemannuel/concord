import { StyleSheet, View } from 'react-native'
import { nameplateFade } from '../../../shared/lib/cosmetics'
import { useServerProfile } from '../hooks/useServerProfile'
import { resolveArt } from '../lib/serverArt'
import { ArtView } from './ArtView'

/** A arte atrás do nome do servidor, no topo da lista de canais: o banner, com o degradê que deixa o nome legível. */
export function ServerHeaderArt({ serverId, fade }: { serverId: string; fade: string }) {
  const art = resolveArt(useServerProfile(serverId)?.banner)
  if (!art) return null
  return (
    <View testID="server-header-art" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <ArtView art={art} animate={false} style={StyleSheet.absoluteFill}>
        <View style={[StyleSheet.absoluteFill, { backgroundImage: nameplateFade(fade) }]} />
      </ArtView>
    </View>
  )
}
