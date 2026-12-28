import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Server } from '../api/servers'
import { SuspendedServerContent } from './SuspendedServerView'

const server = (over: Partial<Server> = {}): Server => ({
  id: 's1',
  name: 'Clube da Noite',
  owner_id: 'dono-1',
  suspended_at: '2026-12-28T15:00:00Z',
  suspended_reason: 'Conteúdo proibido pelas regras da Salinha.',
  ...over
})

describe('SuspendedServerContent', () => {
  it('exibe nome, textos de suspensão, motivo e botão de sair para membro comum', () => {
    const html = renderToStaticMarkup(
      <SuspendedServerContent
        server={server()}
        canLeave
        leaving={false}
        onLeave={vi.fn()}
      />
    )
    expect(html).toContain('Clube da Noite')
    expect(html).toContain('Este servidor foi suspenso')
    expect(html).toContain('O acesso a este servidor foi bloqueado pela equipe da Salinha.')
    expect(html).toContain('Motivo')
    expect(html).toContain('Conteúdo proibido pelas regras da Salinha.')
    expect(html).toContain(
      'Se o servidor for reativado pela equipe, os canais e as mensagens voltam ao normal.'
    )
    expect(html).toContain('Sair do servidor')
    expect(html).toContain('w-full sm:w-auto')
    expect(html).toContain('break-words')
    expect(html).toContain('<svg')
  })

  it('oculta o botão de sair quando o usuário é o dono', () => {
    const html = renderToStaticMarkup(
      <SuspendedServerContent
        server={server()}
        canLeave={false}
        leaving={false}
        onLeave={vi.fn()}
      />
    )
    expect(html).toContain('Este servidor foi suspenso')
    expect(html).not.toContain('Sair do servidor')
  })

  it('trava o botão enquanto está saindo e usa texto padrão se motivo vier vazio', () => {
    const html = renderToStaticMarkup(
      <SuspendedServerContent
        server={server({ suspended_reason: '   ' })}
        canLeave
        leaving
        onLeave={vi.fn()}
      />
    )
    expect(html).toContain('Nenhum motivo informado.')
    expect(html).toContain('disabled=""')
  })
})
