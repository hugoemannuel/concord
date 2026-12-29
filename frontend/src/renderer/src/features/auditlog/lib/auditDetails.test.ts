import { describe, expect, it } from 'vitest'
import type { AuditEntry } from '../api/auditLog'
import { Perm } from '../../servers/lib/permissions'
import { describeChanges } from './auditDetails'

const entry = (over: Partial<AuditEntry>): AuditEntry => ({
  id: 1,
  action: 'role.update',
  created_at: '2026-10-30T12:00:00Z',
  actor_id: 'a1',
  actor_name: 'Fulano',
  actor_avatar_url: null,
  target_type: 'role',
  target_id: 'r1',
  target_name: 'VIP',
  channel_id: '',
  channel_name: '',
  changes: [],
  reason: '',
  ...over
})

describe('detalhes do que mudou', () => {
  it('servidor editado: nome e ícone no rank global (o backend omite o false)', () => {
    const rows = describeChanges(
      entry({
        action: 'server.update',
        target_type: 'server',
        changes: [
          { field: 'show_in_ranking', before: true },
          { field: 'show_in_ranking', after: true }
        ]
      })
    )
    expect(rows).toEqual([
      { label: 'Nome e ícone no rank global', before: 'Visíveis', after: 'Ocultos' },
      { label: 'Nome e ícone no rank global', before: 'Ocultos', after: 'Visíveis' }
    ])
  })

  it('fórum e tópico: ajustes, fechado e fixado em português', () => {
    const rows = describeChanges(
      entry({
        action: 'channel.update',
        target_type: 'channel',
        changes: [
          { field: 'locked', after: true },
          { field: 'default_sort', before: 'activity', after: 'created' },
          { field: 'require_tag', after: true },
          { field: 'tags', before: 'Dúvida', after: 'Dúvida, Aviso' },
          { field: 'type', before: 'topic', after: 'forum' }
        ]
      })
    )
    expect(rows).toEqual([
      { label: 'Fechado pela moderação', before: 'Não', after: 'Sim' },
      { label: 'Ordem dos posts', before: 'Atividade recente', after: 'Data de criação' },
      { label: 'Etiqueta obrigatória', before: 'Não', after: 'Sim' },
      { label: 'Etiquetas', before: 'Dúvida', after: 'Dúvida, Aviso' },
      { label: 'Tipo', before: 'Tópico', after: 'Fórum' }
    ])
  })

  it('canal editado: o modo lento em s/min/h, "Desligado" quando 0', () => {
    const rows = describeChanges(
      entry({
        action: 'channel.update',
        target_type: 'channel',
        changes: [{ field: 'slowmode_seconds', before: 0, after: 120 }]
      })
    )
    expect(rows).toEqual([{ label: 'Modo lento', before: 'Desligado', after: '2 min' }])
  })

  it('canal editado: prazo das mensagens temporárias e visualização única', () => {
    const rows = describeChanges(
      entry({
        action: 'channel.update',
        target_type: 'channel',
        changes: [
          { field: 'disappearing_seconds', before: null, after: 604800 },
          { field: 'disappearing_seconds', before: 604800, after: null },
          { field: 'allow_view_once', before: true, after: false }
        ]
      })
    )
    expect(rows).toEqual([
      { label: 'Mensagens temporárias', before: 'Desativadas', after: '7 dias' },
      { label: 'Mensagens temporárias', before: '7 dias', after: 'Desativadas' },
      { label: 'Visualização única', before: 'Ligada', after: 'Desligada' }
    ])
  })

  it('castigo: o que tirou e por quanto tempo, sem o antes; a votação fica na frase', () => {
    const rows = describeChanges(
      entry({
        action: 'voice.castigo',
        target_type: 'member',
        changes: [
          { field: 'castigo_effects', after: 'speak,listen' },
          { field: 'castigo_duration', after: 600 },
          { field: 'via', after: 'vote' }
        ]
      })
    )
    expect(rows).toEqual([
      { label: 'O que tirou', after: 'Falar, Escutar' },
      { label: 'Duração', after: '10 min' }
    ])
  })

  it('som editado: o nome e o emoji, com "sem emoji" quando ficou vazio', () => {
    const rows = describeChanges(
      entry({
        action: 'sound.update',
        target_type: 'sound',
        changes: [
          { field: 'name', before: 'Corneta', after: 'Buzina' },
          { field: 'emoji', before: '\u{1F3BA}', after: '' }
        ]
      })
    )
    expect(rows).toEqual([
      { label: 'Nome', before: 'Corneta', after: 'Buzina' },
      { label: 'Emoji', before: '\u{1F3BA}', after: 'sem emoji' }
    ])
  })

  it('nome, cor e separação: antes e depois legíveis', () => {
    const rows = describeChanges(
      entry({
        changes: [
          { field: 'name', before: 'VIP', after: 'Super VIP' },
          { field: 'color', after: 0xff8800 },
          { field: 'hoist', before: false, after: true },
          { field: 'mentionable', before: false, after: true },
          { field: 'auto_assign', before: false, after: true }
        ]
      })
    )
    expect(rows).toEqual([
      { label: 'Nome', before: 'VIP', after: 'Super VIP' },
      { label: 'Cor', before: 'sem cor', after: '#FF8800' },
      { label: 'Mostrar separado', before: 'Não', after: 'Sim' },
      { label: 'Qualquer pessoa pode mencionar', before: 'Não', after: 'Sim' },
      { label: 'Atribuir a novos membros', before: 'Não', after: 'Sim' }
    ])
  })

  it('permissões viram a lista do que entrou e do que saiu', () => {
    const rows = describeChanges(
      entry({
        changes: [
          {
            field: 'permissions',
            before: Perm.KICK_MEMBERS | Perm.SPEAK,
            after: Perm.SPEAK | Perm.BAN_MEMBERS | Perm.VIEW_AUDIT_LOG
          }
        ]
      })
    )
    expect(rows).toEqual([
      {
        label: 'Permissões',
        // Na ordem da tela de cargos.
        added: ['Ver registro de auditoria', 'Banir membros'],
        removed: ['Expulsar membros']
      }
    ])
  })

  it('permissões acima de 32 bits aparecem no diff (LOCK_VOICE_CHANNEL)', () => {
    const rows = describeChanges(
      entry({
        changes: [
          {
            field: 'permissions',
            before: Perm.VIEW_CHANNEL,
            after: Perm.VIEW_CHANNEL + Perm.LOCK_VOICE_CHANNEL
          }
        ]
      })
    )
    expect(rows).toEqual([
      {
        label: 'Permissões',
        added: ['Trancar sala de voz'],
        removed: []
      }
    ])
  })

  it('sobrescritas do canal: permitido e negado', () => {
    const rows = describeChanges(
      entry({
        action: 'channel.overwrite.update',
        changes: [
          { field: 'allow', before: 0, after: Perm.VIEW_CHANNEL },
          { field: 'deny', before: Perm.VIEW_CHANNEL, after: 0 }
        ]
      })
    )
    expect(rows).toEqual([
      { label: 'Permitido', added: ['Ver canais'], removed: [] },
      { label: 'Negado', added: [], removed: ['Ver canais'] }
    ])
  })

  it('customização do servidor: a imagem não mostra o endereço', () => {
    expect(
      describeChanges(
        entry({
          action: 'server.update',
          changes: [
            { field: 'banner', before: '/api/server-profile-images/x', after: 'azul' },
            { field: 'strip', after: '/api/server-profile-images/y' },
            { field: 'server_theme_dim', before: 10, after: 20 },
            { field: 'profile_private', before: false, after: true },
            { field: 'tag_name', before: 'ABC', after: 'XYZ' }
          ]
        })
      )
    ).toEqual([
      { label: 'Banner', before: 'imagem', after: 'azul' },
      { label: 'Faixa', before: 'padrão', after: 'imagem' },
      { label: 'Escurecer a imagem', before: '10%', after: '20%' },
      { label: 'Perfil privado', before: 'Não', after: 'Sim' },
      { label: 'Nome da tag', before: 'ABC', after: 'XYZ' }
    ])
  })

  it('fundo do servidor feito à mão: cores, desfoque e posição', () => {
    expect(
      describeChanges(
        entry({
          action: 'server.update',
          changes: [
            { field: 'server_theme_colors', before: '', after: '#112233, #445566 · 90°' },
            { field: 'server_theme_border', before: '#00ff00', after: '' },
            { field: 'server_theme_text', before: '', after: '#ffffff' },
            { field: 'server_theme_blur', before: 0, after: 8 },
            { field: 'server_theme_position', before: '', after: 'top-left' }
          ]
        })
      )
    ).toEqual([
      { label: 'Cor do fundo', before: 'automática', after: '#112233, #445566 · 90°' },
      { label: 'Cor da borda', before: '#00ff00', after: 'automática' },
      { label: 'Cor do texto', before: 'automática', after: '#ffffff' },
      { label: 'Desfoque da imagem', before: 'Desligado', after: '8 px' },
      { label: 'Posição da imagem', before: 'No centro', after: 'No alto, à esquerda' }
    ])
  })

  it('apelido, ícone, tipo e canal principal', () => {
    expect(
      describeChanges(entry({ action: 'member.nickname', changes: [{ field: 'nick', before: 'Ana' }] }))
    ).toEqual([{ label: 'Apelido', before: 'Ana', after: 'sem apelido' }])
    expect(
      describeChanges(entry({ action: 'server.update', changes: [{ field: 'icon', before: '/a.png', after: '' }] }))
    ).toEqual([{ label: 'Ícone', before: 'imagem', after: 'sem ícone' }])
    expect(
      describeChanges(
        entry({ action: 'channel.create', changes: [{ field: 'type', after: 'voice' }, { field: 'private', after: true }] })
      )
    ).toEqual([
      { label: 'Tipo', after: 'Voz' },
      { label: 'Privado', after: 'Sim' }
    ])
    expect(
      describeChanges(
        entry({ action: 'server.update', channel_name: 'avisos', changes: [{ field: 'primary_channel', after: 'c1' }] })
      )
    ).toEqual([{ label: 'Canal principal', after: 'avisos' }])
  })

  it('eventos e convites de visitante', () => {
    const rows = describeChanges(
      entry({
        action: 'event.create',
        changes: [
          { field: 'duration_minutes', before: 0, after: 90 },
          { field: 'recurrence', before: '', after: 'weekly' },
          { field: 'duration', after: '24h' },
          { field: 'can_stream', after: false },
          { field: 'event_actions', after: 3 },
          { field: 'starts_at', before: '', after: '2026-11-01T13:00:00Z' }
        ]
      })
    )
    expect(rows.slice(0, 5)).toEqual([
      { label: 'Duração', after: '1 h 30 min' },
      { label: 'Repetição', after: 'Toda semana' },
      { label: 'Duração do link', after: '1 dia' },
      { label: 'Câmera e tela', after: 'Não' },
      { label: 'Ações nos eventos', after: 'Criar, Editar' }
    ])
    expect(rows[5]).toMatchObject({ label: 'Início' })
    expect(rows[5]).not.toHaveProperty('before')
    expect(rows[5] && 'after' in rows[5] && rows[5].after).toMatch(/2026/)
    // Editar mostra o antes, mesmo vazio.
    expect(
      describeChanges(entry({ action: 'event.update', changes: [{ field: 'duration_minutes', before: 60, after: 90 }] }))
    ).toEqual([{ label: 'Duração', before: '1 h', after: '1 h 30 min' }])
  })

  it('o que já está na frase não repete; o motivo entra no fim', () => {
    expect(
      describeChanges(entry({ action: 'member.role.add', changes: [{ field: 'role', after: 'VIP' }] }))
    ).toEqual([])
    expect(describeChanges(entry({ action: 'voice.mute', changes: [{ field: 'mute', after: true }] }))).toEqual([])
    expect(describeChanges(entry({ action: 'member.ban', reason: 'spam' }))).toEqual([
      { label: 'Motivo', after: 'spam' }
    ])
  })

  it('link próprio e convite com validade', () => {
    expect(describeChanges(entry({ action: 'invite.name', changes: [{ field: 'invite_name', before: 'turma', after: '' }] }))).toEqual([
      { label: 'Link próprio', before: '/convite/turma', after: 'sem link próprio' }
    ])
    expect(
      describeChanges(
        entry({
          action: 'invite.link.create',
          changes: [
            { field: 'invite_expires_in', after: 1800 },
            { field: 'invite_max_uses', after: 0 }
          ]
        })
      )
    ).toEqual([
      { label: 'Vence em', after: '30 minutos' },
      { label: 'Limite de usos', after: 'Sem limite' }
    ])
  })

  it('campo desconhecido aparece com o nome cru', () => {
    expect(describeChanges(entry({ changes: [{ field: 'outro', before: 1, after: 2 }] }))).toEqual([
      { label: 'outro', before: '1', after: '2' }
    ])
  })

  it('cor em degradê e ícone do cargo', () => {
    const changes = [
      { field: 'color_style', before: 'solid', after: 'gradient' },
      { field: 'color_secondary', after: 0xeb459e },
      { field: 'emoji', after: '\u{1F525}' },
      { field: 'icon', before: '/api/role-icons/x' }
    ]
    expect(describeChanges(entry({ action: 'role.update', changes }))).toEqual([
      { label: 'Estilo da cor', before: 'Lisa', after: 'Degradê' },
      { label: 'Segunda cor', before: 'sem cor', after: '#EB459E' },
      { label: 'Emoji', before: 'sem emoji', after: '\u{1F525}' },
      { label: 'Ícone', before: 'imagem', after: 'sem ícone' }
    ])
  })

  it('boas-vindas: quantidades, o que mudou no texto e o novo aceite', () => {
    const changes = [
      { field: 'welcome_enabled', before: false, after: true },
      { field: 'rules', before: 1, after: 2 },
      { field: 'rules_text', after: true },
      { field: 'questions_text', after: true },
      { field: 'answer_roles', before: '', after: 'Jogador' },
      { field: 'rules_again', after: true }
    ]
    expect(describeChanges(entry({ action: 'boasvindas.update', changes }))).toEqual([
      { label: 'Boas-vindas', before: 'Desligadas', after: 'Ligadas' },
      { label: 'Regras', before: '1', after: '2' },
      { label: 'Texto das regras', after: 'mudou' },
      { label: 'Texto das perguntas', after: 'mudou' },
      { label: 'Cargos das respostas', before: 'nenhum', after: 'Jogador' },
      { label: 'Novo aceite das regras', after: 'pedido' }
    ])
  })
})
