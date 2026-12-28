import { Image, StyleSheet, Text, View } from 'react-native'
import { useImageRetry } from '../hooks/useImageRetry'
import { decorationBox } from '../lib/cosmetics'
import { mediaSrc } from '../lib/mediaUrl'
import { colors } from '../theme/tokens'

interface AvatarProps {
  name: string
  /** Foto (caminho relativo do servidor ou URL absoluta); sem ela, a inicial do nome. */
  uri?: string | null
  /** Lado em dp. */
  size: number
  /** Ícone de servidor é quadrado arredondado em vez de círculo. */
  square?: boolean
  /** GIF animado só anima quando pedido (cartão, trilho de servidores, barra de baixo, chamada recebida, como o "always" do desktop); no chat e nas listas fica o primeiro quadro. */
  animated?: boolean
  /** Moldura por cima do avatar (#482, `avatar_decoration_url`); anima junto com o avatar. */
  decorationUrl?: string | null
}

const initialOf = (name: string): string => name.trim().charAt(0).toUpperCase() || '?'

/** Moldura: 1,25x o avatar, centralizada, sem pegar toque nem mexer no layout. */
export function AvatarDecoration({ url, size, animated }: { url: string; size: number; animated: boolean }) {
  const src = mediaSrc(url, { animate: animated })
  if (!src) return null
  const { side, offset } = decorationBox(size)
  return (
    <Image
      testID="avatar-decoration"
      accessibilityElementsHidden
      importantForAccessibility="no"
      pointerEvents="none"
      source={{ uri: src }}
      style={{ position: 'absolute', width: side, height: side, left: offset, top: offset }}
    />
  )
}

export function Avatar({ decorationUrl, ...props }: AvatarProps) {
  if (!decorationUrl) return <AvatarFace {...props} />
  return (
    <View style={{ width: props.size, height: props.size }}>
      <AvatarFace {...props} />
      <AvatarDecoration url={decorationUrl} size={props.size} animated={props.animated ?? false} />
    </View>
  )
}

function AvatarFace({ name, uri, size, square = false, animated = false }: Omit<AvatarProps, 'decorationUrl'>) {
  const src = mediaSrc(uri, { animate: animated })
  const { broken, onError } = useImageRetry(src)
  const radius = square ? size * 0.3 : size / 2
  const box = { width: size, height: size, borderRadius: radius }

  if (src && !broken) {
    return (
      <Image
        accessibilityLabel={`Foto de ${name}`}
        source={{ uri: src }}
        onError={onError}
        style={[styles.image, box]}
      />
    )
  }
  return (
    <View style={[styles.fallback, box]}>
      {/* A letra acompanha a caixa, não o tamanho de fonte do sistema: maior que isso sairia cortada. */}
      <Text allowFontScaling={false} style={[styles.initial, { fontSize: size * 0.42 }]}>{initialOf(name)}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  image: { backgroundColor: colors.bgAccent },
  fallback: { backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  initial: { color: colors.white, fontWeight: '700' }
})
