import { describe, expect, it } from 'vitest'
import type { AuditEntry } from '../api/admin'
import {
  actionLabel,
  actionOptionLabel,
  actorLabel,
  auditDetailParts,
  auditTarget,
  targetTypeLabel
} from './auditLabels'

const entry = (over: Partial<AuditEntry> = {}): AuditEntry => ({
  id: 1,
  actor: { id: 'a1', username: 'ana', display_name: 'Ana', avatar_url: '' },
  action: 'usuario.suspender',
  target_type: 'usuario',
  target_id: 'u9',
  target_label: '@bruno',
  detail: null,
  created_at: '2026-12-14T13:05:00Z',
  ...over
})

describe('actionLabel', () => {
  it('as ações do painel em português', () => {
    expect(actionLabel('usuario.confirmar_email')).toBe('confirmou o e-mail')
    expect(actionLabel('usuario.encerrar_sessoes')).toBe('encerrou as sessões')
    expect(actionLabel('usuario.resetar_senha')).toBe('resetou a senha')
    expect(actionLabel('usuario.alterar_username')).toBe('alterou o @')
    expect(actionLabel('usuario.alterar_nome')).toBe('alterou o nome de exibição')
    expect(actionLabel('usuario.alterar_email')).toBe('alterou o e-mail')
    expect(actionLabel('usuario.limpar_perfil')).toBe('limpou itens do perfil')
    expect(actionLabel('usuario.suspender')).toBe('suspendeu')
    expect(actionLabel('usuario.reativar')).toBe('reativou')
    expect(actionLabel('usuario.fundador_dar')).toBe('deu o Fundador')
    expect(actionLabel('usuario.fundador_tirar')).toBe('tirou o Fundador')
  })
  it('ação que o app não conhece aparece crua', () => {
    expect(actionLabel('outra.coisa')).toBe('outra.coisa')
  })
  it('no seletor, com a primeira letra maiúscula', () => {
    expect(actionOptionLabel('usuario.reativar')).toBe('Reativou')
    expect(actionOptionLabel('outra.coisa')).toBe('outra.coisa')
  })
})

describe('targetTypeLabel', () => {
  it('conta, servidor e aviso; outro tipo cru', () => {
    expect(targetTypeLabel('usuario')).toBe('Conta')
    expect(targetTypeLabel('servidor')).toBe('Servidor')
    expect(targetTypeLabel('aviso')).toBe('Aviso')
    expect(targetTypeLabel('desconhecido')).toBe('desconhecido')
  })
})

describe('actorLabel', () => {
  it('nome, @ quando sem nome, ou conta apagada', () => {
    expect(actorLabel(entry().actor)).toBe('Ana')
    expect(actorLabel({ id: 'a', username: 'ana', display_name: '', avatar_url: '' })).toBe('@ana')
    expect(actorLabel(null)).toBe('Conta apagada')
  })
})

describe('auditTarget', () => {
  it('o rótulo vem pronto do servidor (@ da conta, nome do servidor); sem rótulo, o id', () => {
    expect(auditTarget(entry())).toBe('@bruno')
    expect(auditTarget(entry({ target_type: 'servidor', target_label: 'Clube' }))).toBe('Clube')
    expect(auditTarget(entry({ target_label: '' }))).toBe('u9')
  })
})

describe('auditDetailParts', () => {
  it('motivo e alvo do time', () => {
    expect(auditDetailParts({ motivo: 'spam', alvo_do_time: true })).toEqual([
      'Motivo: spam',
      'alvo do time'
    ])
  })
  it('vazio, nulo ou formato estranho não mostram nada', () => {
    expect(auditDetailParts(null)).toEqual([])
    expect(auditDetailParts('texto')).toEqual([])
    expect(auditDetailParts({ motivo: '  ', alvo_do_time: false })).toEqual([])
  })
  it('antes/depois, e-mail mascarado e itens limpos', () => {
    expect(auditDetailParts({ antes: '@velho', depois: '@novo', motivo: 'suporte' })).toEqual([
      'De @velho para @novo',
      'Motivo: suporte'
    ])
    expect(auditDetailParts({ antes: '', depois: 'Bruno' })).toEqual(['Para Bruno'])
    expect(
      auditDetailParts({
        antes_mascarado: 'a***@x.com',
        depois_mascarado: 'b***@y.com'
      })
    ).toEqual(['De a***@x.com para b***@y.com'])
    expect(auditDetailParts({ itens: ['avatar', 'digitando', 'outro'] })).toEqual([
      'Itens: Avatar, Frase do "digitando", outro'
    ])
    expect(auditDetailParts({ itens: [] })).toEqual([])
  })
})

describe('ações dos comunicados', () => {
  it('têm rótulo em português', () => {
    expect(actionLabel('comunicado.testar')).toBe('mandou um comunicado só para si')
    expect(actionLabel('comunicado.enviar')).toBe('mandou um comunicado')
    expect(targetTypeLabel('comunicado')).toBe('Comunicado')
  })
})

describe('ações de avisos', () => {
  it('têm rótulo em português e mostram o título no detalhe', () => {
    expect(actionLabel('aviso.enviar')).toBe('enviou um aviso')
    expect(actionLabel('aviso.encerrar')).toBe('encerrou um aviso')
    expect(targetTypeLabel('aviso')).toBe('Aviso')
    expect(auditDetailParts({ titulo: 'Atualize seu avatar' })).toEqual(['Título: Atualize seu avatar'])
  })
})

describe('ações de eventos de XP', () => {
  it('têm rótulo em português', () => {
    expect(actionLabel('xp_event.agendar')).toBe('agendou um evento de XP')
    expect(actionLabel('xp_event.alterar')).toBe('alterou um evento de XP')
    expect(actionLabel('xp_event.cancelar')).toBe('cancelou um evento de XP')
    expect(targetTypeLabel('evento_xp')).toBe('Evento de XP')
  })
})

describe('ações de servidores', () => {
  it('têm rótulos em português', () => {
    expect(actionLabel('servidor.suspender')).toBe('suspendeu o servidor')
    expect(actionLabel('servidor.reativar')).toBe('reativou o servidor')
    expect(actionLabel('servidor.apagar')).toBe('apagou o servidor')
    expect(actionLabel('servidor.renomear')).toBe('renomeou o servidor')
    expect(actionLabel('servidor.limpar')).toBe('limpou itens do servidor')
    expect(actionLabel('servidor.transferir_posse')).toBe('transferiu a posse do servidor')
    expect(actionLabel('servidor.revogar_convites')).toBe('revogou os convites do servidor')
  })

  it('mostra transferência de/para, nome apagado e itens limpos do servidor', () => {
    expect(auditDetailParts({ de: 'ana', para: 'bia', motivo: 'saída' })).toEqual([
      'De ana para bia',
      'Motivo: saída'
    ])
    expect(auditDetailParts({ nome: 'Clube', motivo: 'pedido' })).toEqual([
      'Nome: Clube',
      'Motivo: pedido'
    ])
    expect(auditDetailParts({ itens: ['icone', 'descricao', 'faixa', 'tag'] })).toEqual([
      'Itens: Ícone, Descrição, Faixa, Tag'
    ])
  })
})
