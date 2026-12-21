import { useEffect, useState } from 'react'
import { Image, StyleSheet } from 'react-native'
import { mediaSrc } from '../../../../shared/lib/mediaUrl'
import { radius } from '../../../../shared/theme/tokens'
import { getInviteBanner, type InviteBanner } from '../../api/invites'

/** Sempre o quadro parado: a imagem animada pode ter 10 MB, e aqui ela é só o topo da tela. */
const bannerUri = (banner: InviteBanner): string | null => mediaSrc(banner.animated ? `${banner.image}/static` : banner.image)

/** O banner do servidor no topo do convite; sem imagem (ou sem conseguir buscar), nada aparece. */
export function InviteBannerImage({ code }: { code: string }) {
  const [banner, setBanner] = useState<InviteBanner | null>(null)
  useEffect(() => {
    let cancelled = false
    getInviteBanner(code)
      .then((found) => !cancelled && setBanner(found))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [code])
  const uri = banner && bannerUri(banner)
  if (!uri) return null
  return <Image testID="invite-banner" source={{ uri }} resizeMode="cover" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.banner} />
}

const styles = StyleSheet.create({
  banner: { alignSelf: 'stretch', aspectRatio: 3, maxHeight: 160, borderRadius: radius.lg }
})
