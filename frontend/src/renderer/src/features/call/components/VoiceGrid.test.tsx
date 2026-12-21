import { describe, expect, it, vi } from 'vitest'

vi.mock('./StageTiles', () => ({
  MeTile: ({ size }: { size?: string }) => <i data-size={size ?? 'lg'} />,
  PersonTile: ({ size }: { size?: string }) => <i data-size={size ?? 'lg'} />
}))

import { renderToStaticMarkup } from 'react-dom/server'
import VoiceGrid from './VoiceGrid'

const html = (others: number): string =>
  renderToStaticMarkup(
    <VoiceGrid
      gap="gap-6"
      meInfo={{ id: 'me', username: 'me', display_name: 'Eu' }}
      people={Array.from({ length: others }, (_, i) => ({ id: `${i}`, username: '', display_name: `P${i}` }))}
    />
  )
const count = (text: string, part: string): number => text.split(part).length - 1

describe('VoiceGrid', () => {
  it('pouca gente: tiles grandes', () => {
    expect(count(html(3), 'data-size="lg"')).toBe(4)
  })
  it('muita gente (até 25 no grupo): todos em células menores', () => {
    expect(count(html(24), 'data-size="cell"')).toBe(25)
    expect(html(24)).toContain('grid-cols-')
  })
})
