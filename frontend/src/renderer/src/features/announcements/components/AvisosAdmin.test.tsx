import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Aviso } from '../api/avisos'
import { EMPTY_DRAFT, type AvisoDraft } from '../lib/avisos'
import { AvisoFields } from './AvisoForm'
import AvisoHistory from './AvisoHistory'

const fields = (over: Partial<AvisoDraft> = {}): string =>
  renderToStaticMarkup(<AvisoFields draft={{ ...EMPTY_DRAFT, ...over }} onChange={() => {}} />)

describe('AvisoFields', () => {
  it('sem destino, o botão não pede rótulo nem link', () => {
    const html = fields()
    expect(html).toContain('Sem botão')
    expect(html).toContain('Rank global de servidores')
    expect(html).not.toContain('Texto do botão')
    expect(html).not.toContain('https://')
  })

  it('uma tela pede só o rótulo; um link pede também o endereço', () => {
    expect(fields({ destination: 'app:ranking' })).toContain('Texto do botão')
    expect(fields({ destination: 'app:ranking' })).not.toContain('placeholder="https://')
    expect(fields({ destination: 'link' })).toContain('placeholder="https://')
  })
})

const aviso = (id: string, over: Partial<Aviso> = {}): Aviso => ({
  id,
  title: `Aviso ${id}`,
  text: 'texto',
  image_url: '',
  button_label: '',
  button_target: '',
  created_at: '2026-12-11T10:00:00Z',
  expires_at: '2026-12-14T10:00:00Z',
  ...over
})

describe('AvisoHistory', () => {
  const render = (list: Aviso[] | null): string =>
    renderToStaticMarkup(<AvisoHistory list={list} now={new Date('2026-12-11T12:00:00Z')} onEnd={() => {}} />)

  it('só o que está no ar tem o Encerrar e mostra o destinatário', () => {
    const html = render([
      aviso('a'),
      aviso('b', { ended_at: '2026-12-11T11:00:00Z', target_type: 'usuario', target_label: '@ana' }),
      aviso('c', { expires_at: '2026-12-11T11:00:00Z', target_type: 'servidor', target_label: 'Clube' })
    ])
    expect(html).toContain('No ar')
    expect(html).toContain('Encerrado')
    expect(html).toContain('Vencido')
    expect(html).toContain('Todos')
    expect(html).toContain('@ana')
    expect(html).toContain('Servidor: Clube')
    expect(html.match(/<button/g)).toHaveLength(1)
    expect(html).toContain('aria-label="Encerrar o aviso Aviso a"')
  })

  it('vazio e carregando', () => {
    expect(render([])).toContain('Nenhum aviso enviado ainda.')
    expect(render(null)).toContain('Carregando')
  })
})
