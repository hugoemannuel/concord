import { Canvas, Group, Image, LinearGradient, Mask, Picture, Rect, useImage, vec, type DataSourceParam } from '@shopify/react-native-skia'
import { Image as Letreiro, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Animated, { FadeInDown, FadeInUp, useDerivedValue, type SharedValue } from 'react-native-reanimated'
import { useAppActive, useReduceMotion } from '../../profile/hooks/pauseSignals'
import { fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { ART, sleighSize, useCena, type CenaState } from '../hooks/useCena'
import type { FestaKind } from '../lib/agenda'
import type { Size } from '../lib/cena/enquadre'
import { festaTexts } from '../lib/textos'

const vilaAcesa = require('../../../../assets/festas/vila-acesa-pe.webp') as DataSourceParam
const vilaApagada = require('../../../../assets/festas/vila-apagada-pe.webp') as DataSourceParam
const praia = require('../../../../assets/festas/praia-pe.webp') as DataSourceParam
const treno = require('../../../../assets/festas/treno-dourado.webp') as DataSourceParam
const letreiros = {
  natal: { source: require('../../../../assets/festas/feliz-natal.webp'), aspect: 1000 / 599 },
  ano_novo: { source: require('../../../../assets/festas/feliz-ano-novo.webp'), aspect: 1000 / 503 }
}

interface Props {
  kind: FestaKind
  /** Segundos até a virada ao abrir (0 = a festa já começou). */
  countdown: number
  year: string
  name: string
  onClose: () => void
}

/** A ilustração cobre a tela, encostada embaixo e centrada (como o object-fit do desktop). */
export function artRect({ w, h }: Size): { x: number; y: number; width: number; height: number } {
  const scale = Math.max(w / ART.w, h / ART.h)
  const width = ART.w * scale
  const height = ART.h * scale
  return { x: (w - width) / 2, y: h - height, width, height }
}

/** A vila apagada com a acesa por cima, revelada pela luz do trenó. */
function Vila({ size, light, sleigh }: { size: Size; light: SharedValue<number>; sleigh: CenaState['sleigh'] }) {
  const acesa = useImage(vilaAcesa)
  const apagada = useImage(vilaApagada)
  const trenoArt = useImage(treno)
  const rect = artRect(size)
  const start = useDerivedValue(() => vec((light.value - 0.16) * size.w, 0))
  const end = useDerivedValue(() => vec(light.value * size.w, 0))
  const box = sleighSize(size.w)
  return (
    <>
      <Image image={apagada} fit="fill" {...rect} />
      <Mask
        mode="alpha"
        mask={
          <Rect x={0} y={0} width={size.w} height={size.h}>
            <LinearGradient start={start} end={end} colors={['#000000', 'transparent']} />
          </Rect>
        }
      >
        <Image image={acesa} fit="fill" {...rect} />
      </Mask>
      <Group transform={sleigh}>
        <Image image={trenoArt} fit="fill" x={0} y={0} width={box.w} height={box.h} />
      </Group>
    </>
  )
}

function Praia({ size }: { size: Size }) {
  return <Image image={useImage(praia)} fit="fill" {...artRect(size)} />
}

/**
 * O dia de Natal ou a virada do ano em tela cheia, a mesma cena do desktop sobre o Skia (ADR 0123).
 * Fica até a pessoa fechar; tocar no céu solta fogos.
 */
export function FestaCena({ kind, countdown, year, name, onClose }: Props) {
  const { width: w, height: h } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const active = useAppActive()
  const still = useReduceMotion()
  const size = { w, h }
  const { fase, count, picture, light, sleigh, tap } = useCena({ kind, countdown, year, size, active, still })
  const texts = festaTexts(kind, name, year)
  const letreiro = letreiros[kind]
  const letreiroWidth = Math.min(w * 0.82, 440, h * 0.5)
  const titled = fase === 'titulo' || fase === 'mensagem'

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable
        accessible={false}
        testID="festa-ceu"
        style={styles.stage}
        onPress={(e) => tap(e.nativeEvent.locationX, e.nativeEvent.locationY)}
      >
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          {kind === 'natal' ? <Vila size={size} light={light} sleigh={sleigh} /> : <Praia size={size} />}
          <Picture picture={picture} />
        </Canvas>
        {count !== null ? (
          <View style={styles.countWrap} pointerEvents="none">
            <Animated.Text key={count} entering={FadeInDown.duration(180)} style={[styles.count, { fontSize: Math.min(w * 0.62, 300) }]}>
              {count}
            </Animated.Text>
          </View>
        ) : null}
        {titled ? (
          <Animated.View entering={FadeInDown.duration(700)} style={[styles.top, { top: insets.top + spacing.xl }]} pointerEvents="none">
            <Letreiro
              source={letreiro.source}
              accessibilityLabel={texts.title}
              style={{ width: letreiroWidth, height: letreiroWidth / letreiro.aspect }}
            />
            {fase === 'mensagem' ? (
              <Animated.Text entering={FadeInDown.duration(700)} style={styles.message}>
                {texts.message}
              </Animated.Text>
            ) : null}
          </Animated.View>
        ) : null}
        {fase === 'mensagem' ? (
          <Animated.View entering={FadeInUp.duration(700)} style={[styles.bottom, { bottom: insets.bottom + spacing.xl }]} pointerEvents="box-none">
            <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
              <Text style={styles.buttonText}>{texts.button}</Text>
            </Pressable>
            {still ? null : <Text style={styles.hint}>{texts.hintTouch}</Text>}
          </Animated.View>
        ) : null}
        <View style={[styles.close, { top: insets.top + spacing.sm }]}>
          <IconButton icon="close" label="Fechar" onPress={onClose} />
        </View>
      </Pressable>
    </Modal>
  )
}

// As cores são da cena, não do tema: valem com qualquer aparência.
const CREAM = '#fff7e3'
const GOLD = '#f0b232'
const NIGHT = '#04101d'
const VEIL = 'rgba(4, 16, 29, 0.6)'

const styles = StyleSheet.create({
  stage: { flex: 1, backgroundColor: NIGHT },
  countWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingBottom: '45%' },
  count: { color: '#ffd97a', fontWeight: '800', textShadowColor: 'rgba(255, 180, 60, 0.75)', textShadowRadius: 36 },
  top: { position: 'absolute', left: spacing.lg, right: spacing.lg, alignItems: 'center', gap: spacing.md },
  message: {
    color: CREAM,
    fontSize: fontSize.lg,
    fontWeight: '500',
    lineHeight: 26,
    textAlign: 'center',
    maxWidth: 420,
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowRadius: 12
  },
  bottom: { position: 'absolute', left: spacing.lg, right: spacing.lg, alignItems: 'center', gap: spacing.sm },
  button: { minHeight: MIN_TOUCH, paddingHorizontal: spacing.xl, borderRadius: radius.md, backgroundColor: GOLD, justifyContent: 'center' },
  pressed: { opacity: 0.85 },
  buttonText: { color: '#000000', fontSize: fontSize.md, fontWeight: '700' },
  hint: {
    color: CREAM,
    fontSize: fontSize.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: VEIL
  },
  close: { position: 'absolute', right: spacing.sm, borderRadius: 999, backgroundColor: VEIL }
})
