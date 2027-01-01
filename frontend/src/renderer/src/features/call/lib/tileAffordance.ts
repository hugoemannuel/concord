/**
 * Como se reorganiza cada formato: no Destaque, clicar numa transmissão a
 * leva para o bloco grande; nos demais, arrastar uma sobre a outra troca as
 * duas de lugar. Com uma transmissão só não há o que reorganizar.
 */
export type TileInteraction = 'swap' | 'feature' | 'none'

interface TileAffordance {
  canDrag: boolean
  clickToFeature: boolean
  title?: string
  cursor: string
}

const STILL: TileAffordance = { canDrag: false, clickToFeature: false, cursor: '' }

/** O que dá para fazer com o bloco, e como ele mostra isso (dica e cursor). */
export function tileAffordance(interaction: TileInteraction, featured: boolean): TileAffordance {
  if (interaction === 'swap') {
    return {
      canDrag: true,
      clickToFeature: false,
      title: 'Arraste sobre outra transmissão para trocar de lugar',
      cursor: 'cursor-grab active:cursor-grabbing'
    }
  }
  if (interaction === 'feature' && !featured) {
    return {
      canDrag: false,
      clickToFeature: true,
      title: 'Clique para pôr em destaque',
      cursor: 'cursor-pointer'
    }
  }
  return STILL
}
