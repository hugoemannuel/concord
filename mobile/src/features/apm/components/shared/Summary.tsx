import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { TileGrid, type Tile } from '../../../team/components/kit/Blocks'
import { TermsHelp, type TermLabel } from './TermsHelp'

/** O que explicar dos números dos pedidos. */
export const TOTALS_TERMS: readonly TermLabel[] = [
  { label: 'Pedidos por minuto', term: 'pedidos' },
  { label: 'Metade em até', term: 'p50' },
  { label: '95% em até', term: 'p95' },
  { label: '99% em até', term: 'p99' },
  { label: 'Com falha', term: 'falhas' },
  { label: 'Recusados', term: 'recusas' },
  { label: 'Banco por pedido', term: 'banco' },
  { label: 'Consultas por pedido', term: 'consultasPorPedido' }
]

/** O que explicar dos números das telas. */
export const RENDER_TERMS: readonly TermLabel[] = [
  { label: 'Engasgaram', term: 'engasgos' },
  { label: 'Metade em até', term: 'p50' },
  { label: '95% em até', term: 'p95' },
  { label: 'Desenhos', term: 'desenhos' },
  { label: 'Trabalho evitado', term: 'memo' }
]

/** Os números do período, contra o que estão sendo comparados e o que cada um quer dizer. */
export function Summary({ tiles, compared, terms }: { tiles: readonly Tile[]; compared: boolean; terms: readonly TermLabel[] }) {
  return (
    <>
      <TileGrid tiles={tiles} />
      <Text style={styles.note}>
        {compared ? '“Antes” é o período de mesmo tamanho que terminou quando este começou.' : 'Sem comparação: o período anterior tem poucos dados.'}
      </Text>
      <TermsHelp terms={terms} />
    </>
  )
}

const styles = StyleSheet.create({ note: { color: colors.textMuted, fontSize: fontSize.xs } })
