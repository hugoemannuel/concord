import { describe, expect, it } from 'vitest'
import { PuzzleIcon, SoccerBallIcon } from '../../../shared/ui/icons'
import { PLUGIN_ICONS } from '../api/plugins'
import { PLUGIN_ICON_INFO, pluginIcon } from './pluginIcon'

describe('pluginIcon', () => {
  it('bola vira a bola de futebol', () => {
    expect(pluginIcon('bola')).toBe(SoccerBallIcon)
  })

  it('todo ícone da ficha tem desenho próprio e nome', () => {
    expect(Object.keys(PLUGIN_ICON_INFO)).toEqual([...PLUGIN_ICONS])
    expect(new Set(PLUGIN_ICONS.map(pluginIcon)).size).toBe(PLUGIN_ICONS.length)
  })

  it('quebra-cabeca, desconhecido e ausente viram o quebra-cabeça', () => {
    expect(pluginIcon('quebra-cabeca')).toBe(PuzzleIcon)
    expect(pluginIcon('xyz' as never)).toBe(PuzzleIcon)
    expect(pluginIcon(undefined)).toBe(PuzzleIcon)
  })
})
