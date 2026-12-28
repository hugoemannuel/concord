import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import type { ReportItem } from '../../reports/api/reports'
import type { OwnedServer } from '../api/moderacao'
import { banError, banInput, membersLabel, withChoice, type BanDraft } from './banForm'
import { moderacaoError } from './errors'
import { historyLine, seenText, when } from './history'
import { noticeIdFromLink, noticeIdInMessage } from './noticeLink'
import { readyText, reportedItems, textAfterRule } from './rules'

const servers: OwnedServer[] = [
  { id: 'a', name: 'Alfa', members: 3, candidates: [{ id: 'bia', name: 'Bia', admin: true }] },
  { id: 'b', name: 'Beta', members: 1, candidates: [] }
]
const draft: BanDraft = { reason: ' violência ', choices: {}, confirmed: false }

describe('mensagem pronta', () => {
  it('trocar o motivo troca a mensagem intacta', () => {
    expect(textAfterRule(readyText('violencia', 'profile'), 'violencia', 'odio', 'profile')).toBe(readyText('odio', 'profile'))
    expect(textAfterRule('', 'outro', 'odio', 'message')).toBe(readyText('odio', 'message'))
  })

  it('servidor: fala do servidor, com o nome dele, e troca junto com o motivo', () => {
    const violencia = readyText('violencia', 'server', 'Clube $1')
    expect(violencia).toContain('O seu servidor “Clube $1”')
    expect(textAfterRule(violencia, 'violencia', 'odio', 'server', 'Clube $1')).toBe(readyText('odio', 'server', 'Clube $1'))
    expect(readyText('outro', 'server', 'Clube')).toBe('')
  })

  it('nunca apaga o que o time escreveu', () => {
    expect(textAfterRule('meu texto', 'violencia', 'odio', 'profile')).toBe('meu texto')
  })
})

describe('reportedItems', () => {
  it('marca o que a pessoa tinha na hora da denúncia, também no perfil do servidor', () => {
    const report = {
      evidence_snapshot: {
        profile: { avatar_url: '/a.png', bio: '', typing_text: 'oi', server_profile: { server_id: 's', bio: 'local' } }
      }
    } as ReportItem
    expect(reportedItems(report)).toEqual(['avatar', 'digitando', 'bio'])
    expect(reportedItems({ evidence_snapshot: {} } as ReportItem)).toEqual([])
  })
})

describe('banir', () => {
  it('sem mexer nos servidores, todos ficam como estão', () => {
    expect(banError(draft, servers)).toBeNull()
    expect(banInput(draft, servers)).toEqual({
      reason: 'violência',
      confirm_delete: false,
      servers: [
        { server_id: 'a', action: 'manter', new_owner_id: '' },
        { server_id: 'b', action: 'manter', new_owner_id: '' }
      ]
    })
  })

  it('pede motivo, novo dono e a confirmação de apagar', () => {
    expect(banError({ ...draft, reason: ' ' }, servers)).toBe('Escreva o motivo.')
    expect(banError(withChoice(draft, 'a', { action: 'passar' }), servers)).toBe('Escolha o novo dono de Alfa.')
    const apagar = withChoice(draft, 'b', { action: 'apagar' })
    expect(banError(apagar, servers)).toContain('apagar o servidor')
    expect(banError({ ...apagar, confirmed: true }, servers)).toBeNull()
  })

  it('mudar um destino derruba a confirmação já dada', () => {
    expect(withChoice({ ...draft, confirmed: true }, 'a', { action: 'apagar' }).confirmed).toBe(false)
  })

  it('conta os membros', () => {
    expect([membersLabel(1), membersLabel(2)]).toEqual(['Só a pessoa dentro', '2 membros'])
  })
})

describe('historyLine', () => {
  const line = (kind: string, detail: Record<string, unknown> | null = {}, actor: string | null = 'Lia') =>
    historyLine({ id: 1, kind, actor_name: actor, detail, created_at: '' })

  it('conta cada ação', () => {
    expect(line('aviso', { days: 3, text: 'mude' })).toEqual({ text: 'Lia avisou a pessoa. Prazo: 3 dias.', quote: 'mude' })
    expect(line('explicacao', { text: 'era meme', late: true }).text).toBe('A pessoa se explicou depois do prazo.')
    expect(line('explicacao').text).toBe('A pessoa se explicou.')
    expect(line('limpeza', { items: ['avatar', 'digitando'] }).text).toBe('Lia removeu do perfil: avatar, frase do “digitando”.')
    expect(line('suspensao', { days: 0 }).text).toBe('Lia suspendeu a conta. Duração: até o time liberar.')
    expect(line('reativacao', { expired: true }).text).toBe('O prazo acabou e a conta voltou.')
    expect(line('reativacao', null, null).text).toBe('Alguém do time reativou a conta.')
    expect(line('reabertura').text).toBe('Lia reabriu a denúncia.')
    expect(line('nova-acao').text).toBe('nova-acao')
  })

  it('o banimento lista os servidores e avisa o que falhou', () => {
    const servers = [
      { server_id: 'a', name: 'Alfa', action: 'passar', new_owner: 'Bia' },
      { server_id: 'b', name: 'Beta', action: 'apagar', failed: true }
    ]
    expect(line('banimento', { reason: 'x', servers }).extra).toEqual([
      'Alfa: passou para Bia',
      'Beta: mantido (a mudança falhou, confira o servidor)'
    ])
    expect(line('banimento').extra).toEqual([])
    expect(line('limpeza').text).toContain('removeu')
  })
})

describe('seenText', () => {
  it('diz se a pessoa viu o aviso, com a hora quando há', () => {
    const at = '2026-12-24T18:02:00Z'
    expect(seenText({ seen: true, seen_at: at })).toBe(`Visto em ${when(at)}`)
    expect(seenText({ seen: true, seen_at: null })).toBe('Visto')
    expect(seenText({ seen: false })).toBe('Ainda não abriu')
  })

  it('fica calado no que não é aviso e com servidor antigo', () => {
    expect(seenText({ seen: null })).toBeNull()
    expect(seenText({})).toBeNull()
  })
})

describe('link do aviso', () => {
  const id = '11111111-1111-4111-8111-111111111111'
  it('acha o id e ignora o resto', () => {
    expect(noticeIdInMessage(`Aviso.\n\nhttps://x.io/aviso/${id}`)).toBe(id)
    expect(noticeIdInMessage('https://x.io/aviso/abc e texto')).toBeNull()
    expect(noticeIdFromLink(`ftp://x.io/aviso/${id}`)).toBeNull()
    expect(noticeIdFromLink('nada')).toBeNull()
  })
})

describe('moderacaoError', () => {
  it('traduz o código e cai numa frase geral', () => {
    expect(moderacaoError(new ApiError(409, 'x', 'protected_account'))).toContain('Conta do time')
    expect(moderacaoError(new Error('x'))).toBe('Não foi possível concluir. Tente de novo.')
  })
})
