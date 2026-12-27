import { StyleSheet } from 'react-native'
import { PlateLayer } from '../../../shared/ui/PlateLayer'
import type { ServerArt } from '../api/serverProfile'
import { ArtView } from './ArtView'

/** O fundo do servidor atrás de uma linha ou degrau, como a faixa das pessoas (`Nameplate`): só o quadro parado. */
export function ArtPlate({ art, fade }: { art: ServerArt | null; fade?: string }) {
  if (!art) return null
  return (
    <PlateLayer testID="art-plate" fade={fade}>
      <ArtView art={art} animate={false} style={StyleSheet.absoluteFill} />
    </PlateLayer>
  )
}
