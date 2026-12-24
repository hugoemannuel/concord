import { useEffect, useState } from 'react'
import { Image, StyleSheet } from 'react-native'
import { colors, radius } from '../../../shared/theme/tokens'
import { ensureMediaToken } from '../../chat/store/mediaToken'
import { eventBannerUrl } from '../api/events'

/** O banner do evento; `localUri` é o que acabou de ser escolhido no aparelho. */
export function EventBanner({ bannerId, localUri }: { bannerId: string | null; localUri?: string | null }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    if (!bannerId) return
    let alive = true
    ensureMediaToken()
      .then((token) => alive && setSrc(eventBannerUrl(bannerId, token)))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [bannerId])
  const uri = bannerId ? (localUri ?? src) : null
  return uri ? <Image source={{ uri }} style={styles.banner} resizeMode="cover" accessibilityIgnoresInvertColors /> : null
}

const styles = StyleSheet.create({
  banner: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.lg, backgroundColor: colors.bgAccent }
})
