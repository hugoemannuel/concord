import { useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { colors, radius } from '../../../shared/theme/tokens'
import { ThemePanel } from '../../appearance/components/ThemePanel'
import { useServerLook } from '../hooks/useServerLook'
import { useServerProfile } from '../hooks/useServerProfile'
import { coverFrame, type Size } from '../lib/coverFrame'
import type { ServerBackdropLook } from '../lib/serverBackdrop'

interface BackdropArtProps {
  look: ServerBackdropLook
  /** A prévia é uma miniatura: o desfoque encolhe junto. */
  blurScale?: number
}

/** A imagem cobrindo a área, apoiada onde o servidor escolheu. */
function BackdropImage({ look, blurScale = 1, box }: BackdropArtProps & { box: Size | null }) {
  const [natural, setNatural] = useState<Size | null>(null)
  const frame = coverFrame(box, natural, look.position)
  return (
    <Image
      testID="server-backdrop-image"
      source={{ uri: look.image }}
      resizeMode="cover"
      blurRadius={(look.blur ?? 0) / blurScale}
      onLoad={(e) => setNatural(e.nativeEvent.source)}
      style={frame ? [styles.placed, frame] : StyleSheet.absoluteFill}
    />
  )
}

/** A arte com o véu por cima (também a prévia do editor). */
export function BackdropArt({ look, blurScale }: BackdropArtProps) {
  const [box, setBox] = useState<Size | null>(null)
  return (
    <View
      testID="server-backdrop"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(e) => setBox(e.nativeEvent.layout)}
      style={[StyleSheet.absoluteFill, styles.clip, { backgroundColor: look.color }, look.gradient ? { backgroundImage: look.gradient } : null]}
    >
      {look.image ? <BackdropImage key={look.image} look={look} blurScale={blurScale} box={box} /> : null}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bgPrimary, opacity: look.veil }]} />
    </View>
  )
}

interface ServerBackdropProps {
  serverId: string | undefined
  /** Onde fica: a lista de canais ("side") ou o chat. */
  panel?: 'chat' | 'side'
  rounded?: boolean
}

/**
 * O fundo que o servidor escolheu, atrás da lista de canais e do chat dele, com a borda. Sem ele, ou para quem desligou
 * em Aparência, o do tema da pessoa.
 */
export function ServerBackdrop({ serverId, panel = 'chat', rounded = false }: ServerBackdropProps) {
  useServerProfile(serverId)
  const look = useServerLook(serverId)
  if (!look) return <ThemePanel kind={panel} />
  return (
    <>
      <BackdropArt look={look} />
      {look.border ? <View testID="server-border" pointerEvents="none" style={[StyleSheet.absoluteFill, styles.border, rounded && styles.rounded, { borderColor: look.border }]} /> : null}
    </>
  )
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  placed: { position: 'absolute' },
  border: { borderWidth: 1 },
  rounded: { borderTopLeftRadius: radius.lg }
})
