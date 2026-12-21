import { describe, expect, it, vi } from 'vitest'

vi.mock('../StyledName', () => ({ default: ({ name }: { name: string }) => <b>{name}</b> }))

import { renderToStaticMarkup } from 'react-dom/server'
import type { CardProfile } from '../ProfileCardBody'
import CardNames from './CardNames'

const profile = { id: 'u1', username: 'ana', display_name: 'Ana', pronouns: 'ela/dela' } as CardProfile

describe('CardNames', () => {
  it('usuário e pronomes separados por ·, sem •', () => {
    const html = renderToStaticMarkup(<CardNames profile={profile} you={false} />)
    expect(html).not.toContain('•')
    expect(html).toMatch(/<span>ana<\/span><span[^>]*> · <\/span><span[^>]*>ela\/dela/)
  })
})

describe('CardNames com apelido', () => {
  const text = (over: Partial<CardProfile>): string =>
    renderToStaticMarkup(<CardNames profile={{ ...profile, ...over }} you={false} />)

  it('apelido de amigo em destaque e o nome de verdade embaixo', () => {
    const html = text({ friend_nickname: 'Prima' })
    expect(html.indexOf('<b>Prima</b>')).toBeLessThan(html.indexOf('<b>Ana</b>'))
    expect(html).toContain('title="Nome de exibição"')
    expect(html).not.toContain('neste servidor')
  })

  it('num servidor em que a pessoa tem apelido, ele continua visível', () => {
    const html = text({ friend_nickname: 'Prima', nickname: 'Aninha' })
    expect(html).toContain('<b>Prima</b>')
    expect(html).toContain('<b>Ana</b>')
    expect(html).toContain('Aninha neste servidor')
  })

  it('só com o apelido do servidor, igual a antes', () => {
    const html = text({ nickname: 'Aninha' })
    expect(html).toContain('<b>Aninha</b>')
    expect(html).toContain('title="Nome de exibição (fora deste servidor)"')
    expect(text({})).not.toContain('Nome de exibição')
  })
})
