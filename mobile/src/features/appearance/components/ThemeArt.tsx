import { useEffect, useMemo } from 'react'
import { Image, StyleSheet, View, type LayoutRectangle } from 'react-native'
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'
import { mediaSrc } from '../../../shared/lib/mediaUrl'
import type { ThemeArtLook, ThemePanelFill } from '../../../shared/theme/savedTheme'
import { EffectCanvas } from '../../profile/components/card/EffectCanvas'
import { useEffectMotion } from '../../profile/hooks/useEffectMotion'
import { withAlpha } from '../lib/colorMath'
import { EFFECT_PEAK } from '../lib/paletteSurfaces'
import { backdropFx } from '../lib/themeBackdrop'

/** Onde cada mancha de luz fica e para onde ela flutua (frações do espaço). */
const BLOBS = [
  { left: -0.3, top: -0.15, dx: 0.2, dy: 0.1, ms: 19_000 },
  { left: 0.35, top: 0.1, dx: -0.2, dy: 0.12, ms: 23_000 },
  { left: -0.25, top: 0.45, dx: 0.25, dy: -0.1, ms: 27_000 },
  { left: 0.3, top: 0.6, dx: -0.15, dy: -0.15, ms: 21_000 }
] as const
const BLOB_SIZE = 1

type Size = Pick<LayoutRectangle, 'width' | 'height'>

function Blob({ color, index, size, moving }: { color: string; index: number; size: Size; moving: boolean }) {
  const { left, top, dx, dy, ms } = BLOBS[index]
  const drift = useSharedValue(0)
  useEffect(() => {
    if (!moving) return
    drift.value = withRepeat(withTiming(1, { duration: ms, easing: Easing.inOut(Easing.sin) }), -1, true)
    return () => cancelAnimation(drift)
  }, [moving, ms, drift])
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: drift.value * dx * size.width }, { translateY: drift.value * dy * size.height }] }))
  const side = Math.max(size.width, size.height * 0.6) * BLOB_SIZE
  const light = { backgroundImage: `radial-gradient(circle at center, ${color}, ${withAlpha(color, 0)} 70%)` }
  return <Animated.View style={[styles.blob, { left: left * size.width, top: top * size.height, width: side, height: side }, light, style]} />
}

/** "Brilho de fundo": manchas de luz que flutuam devagar. */
function Glow({ glow, size, moving }: { glow: NonNullable<ThemeArtLook['glow']>; size: Size; moving: boolean }) {
  return (
    <View testID="theme-glow" style={[StyleSheet.absoluteFill, { opacity: glow.opacity }]}>
      {BLOBS.map((_, i) => (
        <Blob key={i} index={i} color={glow.colors[i]} size={size} moving={moving} />
      ))}
    </View>
  )
}

const gradientOf = (gradient: string | undefined) => (gradient ? { backgroundImage: gradient } : null)

/** O topo onde fica o efeito "Só o topo". */
const TOP_AREA = 0.32

interface ThemeArtProps {
  art: ThemeArtLook
  size: Size
  /** Miniatura: sem o efeito animado e com o brilho parado. */
  still?: boolean
}

/** O que fica atrás dos painéis: o fundo principal, a imagem com o véu, o brilho e o efeito animado. */
export function ThemeArt({ art, size, still = false }: ThemeArtProps) {
  const motion = useEffectMotion()
  const fx = useMemo(() => (still ? null : backdropFx(art.effect)), [art.effect, still])
  return (
    <View testID="theme-art" style={[StyleSheet.absoluteFill, { backgroundColor: art.color }, gradientOf(art.gradient)]}>
      {art.image ? (
        <>
          <Image source={art.image.asset ?? { uri: mediaSrc(art.image.path) ?? undefined }} resizeMode="cover" blurRadius={art.image.blur} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: art.image.veil }]} />
        </>
      ) : null}
      {art.glow ? <Glow glow={art.glow} size={size} moving={!still && motion === 'run'} /> : null}
      {fx ? (
        <View style={[StyleSheet.absoluteFill, { opacity: EFFECT_PEAK }]}>
          <EffectCanvas fx={fx} width={size.width} height={size.height} bannerHeight={size.height * TOP_AREA} />
        </View>
      ) : null}
    </View>
  )
}

/** A cor de um painel por cima da arte (translúcida quando há arte). */
export function PanelFill({ fill }: { fill: ThemePanelFill }) {
  return <View style={[StyleSheet.absoluteFill, { backgroundColor: fill.color }, gradientOf(fill.gradient)]} />
}

const styles = StyleSheet.create({ blob: { position: 'absolute' } })
