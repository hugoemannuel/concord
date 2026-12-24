import { useEffect, useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { API_BASE_URL } from '../../../shared/lib/config'
import { radius, veil } from '../../../shared/theme/tokens'
import { stickerFileUrl } from '../../chat/lib/attachments'
import { emojiFileUrl } from '../../chat/lib/emojiToken'
import { ensureMediaToken } from '../../chat/store/mediaToken'
import type { ManagedKind } from '../hooks/useServerExpressions'

export type ExpressionImageKind = Exclude<ManagedKind, 'sound'>

/** A imagem do emoji ou da figurinha (com o token de mídia), num quadrado da lista. */
export function ExpressionImage({ kind, id, size = 40 }: { kind: ExpressionImageKind; id: string; size?: number }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    let cancelled = false
    ensureMediaToken()
      .then((token) => !cancelled && setSrc(kind === 'emoji' ? emojiFileUrl(API_BASE_URL, id, token) : stickerFileUrl(API_BASE_URL, id, token)))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [kind, id])
  return <View style={[styles.box, { width: size, height: size }]}>{src ? <Image source={{ uri: src }} style={styles.image} resizeMode="contain" accessible={false} /> : null}</View>
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.md, backgroundColor: veil(0.04), overflow: 'hidden' },
  image: { width: '100%', height: '100%' }
})
