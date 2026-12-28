import { StyleSheet, View } from 'react-native'
import { bandsOf, type NameCopy, type NameLook } from '../../lib/name/nameLook'
import type { Stops } from '../../lib/name/nameInk'
import { NameText, type NameParts } from './NameText'

type Still = Extract<NameLook, { kind: 'still' }>

/** Uma cópia por baixo do nome (contorno, sombra 3D, brilho largo). */
function Under({ copy, name, text, lines }: { copy: NameCopy } & Omit<NameParts, 'box' | 'size'>) {
  return <NameText copy name={name} lines={lines} shadow={copy.shadow} style={[text, { color: copy.color, transform: [{ translateX: copy.x }, { translateY: copy.y }] }]} />
}

/** Sólido, degradê, neon, Toon, Pop e sombra 3D: sem animação. O nome comum continua sendo um Text só. */
export function StillName({ look, name, text, box, lines }: { look: Still } & NameParts) {
  const main = { name, lines, stops: look.stops, shadow: look.shadow }
  const color = look.color ? { color: look.color } : null
  if (!look.copies) return <NameText {...main} style={[text, box, color]} />
  return (
    <View style={box}>
      {look.copies.map((copy, i) => (
        <Under key={i} copy={copy} name={name} text={text} lines={lines} />
      ))}
      <NameText {...main} style={[text, color]} />
    </View>
  )
}

/** O nome em fatias de cima para baixo, cada uma de uma cor (o degradê em pé do Fogo e do Cromado). */
export function Bands({ bands, name, text, lines }: { bands: Stops } & Pick<NameParts, 'name' | 'text' | 'lines'>) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {bandsOf(bands).map((band, i) => (
        <View key={i} style={[styles.band, { top: band.top, height: band.height }]}>
          <View style={[styles.whole, { top: band.innerTop, height: band.innerHeight }]}>
            <NameText copy name={name} lines={lines} style={[text, { color: band.color }]} />
          </View>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  band: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' },
  whole: { position: 'absolute', left: 0, right: 0 }
})
