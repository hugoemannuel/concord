import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native'
import { colors, radius, spacing, veil } from '../../../shared/theme/tokens'
import { MediaLightbox } from '../../chat/components/MediaLightbox'
import { useProofUrl } from '../hooks/useProofUrl'

/** Miniatura de uma prova guardada; o toque abre a imagem ampliada. */
export function ProofThumb({ serverId, proofId, index }: { serverId: string; proofId: string; index: number }) {
  const proof = useProofUrl(serverId, proofId)
  const [open, setOpen] = useState(false)
  const label = `Prova ${index + 1}`
  if (proof.status !== 'ready') {
    const failed = proof.status === 'failed'
    return (
      <View accessible accessibilityRole="image" accessibilityLabel={failed ? `${label}: não foi possível abrir` : `${label}: carregando`} style={styles.thumb}>
        {failed ? <Ionicons name="image-outline" size={20} color={colors.textFaint} /> : <ActivityIndicator color={colors.textMuted} />}
      </View>
    )
  }
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`Ampliar ${label.toLowerCase()}`} onPress={() => setOpen(true)} style={styles.thumb}>
        <Image source={{ uri: proof.url }} style={styles.image} />
      </Pressable>
      {open ? <MediaLightbox images={[{ file: { id: proofId, filename: label, mimeType: 'image/jpeg', src: proof.url } }]} fileActions={false} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

/** As provas de um registro, lado a lado. */
export function ProofList({ serverId, proofIds }: { serverId: string; proofIds: string[] }) {
  if (proofIds.length === 0) return null
  return (
    <View accessibilityLabel="Provas" style={styles.list}>
      {proofIds.map((id, i) => (
        <ProofThumb key={id} serverId={serverId} proofId={id} index={i} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  thumb: { width: 72, height: 72, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: veil(0.06) },
  image: { width: '100%', height: '100%' }
})
