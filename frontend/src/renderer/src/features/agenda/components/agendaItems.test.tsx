import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('../../../shared/ui/Avatar', () => ({ default: () => <span>avatar</span> }))

vi.mock('../api/agenda', () => ({ seeReminders: vi.fn().mockResolvedValue(undefined) }))

import { seeReminders } from '../api/agenda'
import type { Message } from '../../chat/api/messages'
import type { MessageReminder, ScheduledMessage } from '../api/agenda'
import { MemoryRouter } from 'react-router-dom'
import { useSearchStore } from '../../chat/store/searchStore'
import { openReminder, reminderDestination } from '../pages/ReminderRedirect'
import { ClockIcon } from '../../../shared/ui/icons'
import { PanelBody } from './PanelStates'
import ScheduleButton from './ScheduleButton'
import ReminderItem from './ReminderItem'
import ScheduledItem from './ScheduledItem'
import WhenPicker from './WhenPicker'
import { scheduleTimes } from '../lib/quickTimes'

const noop = (): void => {}
const now = new Date(2026, 11, 21, 15, 0)

const scheduled = (over: Partial<ScheduledMessage> = {}): string =>
  renderToStaticMarkup(
    <ScheduledItem
      item={{
        id: 's1',
        channel_id: 'c1',
        content: '**bora** jogar',
        send_at: new Date(2026, 11, 22, 9, 0).toISOString(),
        status: 'pending',
        origin: { server_id: 'sv', server_name: 'Salinha', channel_name: 'geral' },
        ...over
      }}
      now={now}
      busy={false}
      actions={{ onSendNow: noop, onReschedule: noop, onEdit: noop, onCopy: noop, onRemove: noop }}
    />
  )

describe('ScheduledItem', () => {
  it('pendente: para onde vai, o texto, quando sai e as ações', () => {
    const html = scheduled()
    for (const text of ['geral', 'Salinha', 'bora jogar', 'Vai sair amanhã às 09:00', 'Mudar horário', 'Enviar agora']) {
      expect(html).toContain(text)
    }
    expect(html).toContain('aria-label="Apagar mensagem agendada"')
    expect(html).not.toContain('Copiar texto')
  })

  it('a que não saiu mantém o texto, diz o motivo e deixa copiar e reagendar', () => {
    const html = scheduled({ status: 'failed', fail_reason: 'room_gone', origin: undefined })
    for (const text of ['bora jogar', 'Não foi enviada.', 'foi apagada', 'Conversa indisponível', 'Reagendar', 'Copiar texto']) {
      expect(html).toContain(text)
    }
  })

  it('saindo agora: nada mais pode ser mudado', () => {
    const html = scheduled({ status: 'sending', reply_to_id: 'm1' })
    expect(html).toContain('Saindo agora…')
    expect(html).toContain('Em resposta a uma mensagem')
    expect(html.match(/disabled=""/g)).toHaveLength(4)
  })
})

const reminder = (over: Partial<MessageReminder> = {}): MessageReminder => ({
  id: 'r1',
  message_id: 'm1',
  remind_at: new Date(2026, 11, 22, 9, 0).toISOString(),
  state: 'ok',
  message: {
    id: 'm1',
    channel_id: 'c1',
    author_id: 'u1',
    content: 'reunião',
    created_at: '2026-12-20T12:00:00Z'
  } as Message,
  origin: { server_id: 'sv', channel_name: 'geral' },
  ...over
})
const item = (r: MessageReminder): string =>
  renderToStaticMarkup(<ReminderItem reminder={r} now={now} onOpen={noop} onMove={noop} onRemove={noop} />)

describe('ReminderItem', () => {
  it('por vir e já avisado', () => {
    expect(item(reminder())).toContain('Vai avisar amanhã às 09:00')
    const fired = item(reminder({ fired_at: new Date(2026, 11, 21, 14, 0).toISOString() }))
    expect(fired).toContain('Avisou hoje às 14:00')
    expect(fired).toContain('Lembrar de novo')
    expect(fired).toContain('title="Ir para a mensagem"')
  })

  it('apagada ou sem acesso: só o aviso, sem abrir', () => {
    const deleted = item(reminder({ state: 'deleted', message: undefined }))
    expect(deleted).toContain('Mensagem apagada')
    expect(deleted).not.toContain('Ir para a mensagem')
    expect(item(reminder({ state: 'no_access', message: undefined }))).toContain('não tem mais acesso')
  })
})

describe('reminderDestination', () => {
  it('abre a sala e a mensagem; sem mensagem, nada', () => {
    expect(reminderDestination(reminder())).toEqual({
      path: '/servers/sv/channels/c1',
      room: 'channel:c1',
      messageId: 'm1'
    })
    expect(reminderDestination(reminder({ state: 'deleted', message: undefined }))).toBeNull()
    expect(reminderDestination(undefined)).toBeNull()
  })
})

describe('WhenPicker', () => {
  it('mostra os atalhos com o horário e o campo livre com limites', () => {
    const html = renderToStaticMarkup(
      <WhenPicker times={scheduleTimes} maxDays={30} confirmLabel="Agendar" busy={false} onPick={noop} />
    )
    expect(html).toContain('Em 1 hora')
    expect(html).toContain('amanhã às 09:00')
    expect(html).toMatch(/type="datetime-local"[^>]*min="\d{4}-/)
    expect(html).toContain('Agendar')
  })
})

describe('openReminder', () => {
  it('mensagem de tópico leva ao tópico, dentro do canal pai', () => {
    const navigate = vi.fn()
    openReminder(reminder({ origin: { server_id: 'sv', channel_name: 'Raid', topic_parent_id: 'pai' } }), navigate)
    expect(navigate).toHaveBeenCalledWith('/servers/sv/channels/pai/topicos/c1', { replace: true })
    expect(useSearchStore.getState().pendingJump).toEqual({ room: 'channel:c1', messageId: 'm1' })
  })

  it('abre a sala, pede o pulo e dá por visto; apagada, vai para a lista', () => {
    const navigate = vi.fn()
    openReminder(reminder(), navigate)
    expect(navigate).toHaveBeenCalledWith('/servers/sv/channels/c1', { replace: true })
    expect(useSearchStore.getState().pendingJump).toEqual({ room: 'channel:c1', messageId: 'm1' })
    expect(seeReminders).toHaveBeenCalledWith(['r1'])
    openReminder(reminder({ state: 'deleted', message: undefined }), navigate)
    expect(navigate).toHaveBeenLastCalledWith('/favoritas/lembretes', { replace: true })
  })
})

describe('PanelBody', () => {
  const panel = (over: { loaded?: boolean; failed?: boolean; count?: number }): string =>
    renderToStaticMarkup(
      <PanelBody loaded failed={false} count={0} icon={ClockIcon} emptyTitle="Vazia" emptyText="Dica" {...over}>
        <p>lista</p>
      </PanelBody>
    )

  it('lista, vazio, carregando e erro', () => {
    expect(panel({ count: 1, failed: true })).toContain('lista')
    expect(panel({})).toContain('Vazia')
    expect(panel({ loaded: false })).not.toContain('Vazia')
    expect(panel({ loaded: false, failed: true })).toContain('Tentar de novo')
  })
})

describe('ScheduleButton', () => {
  const button = (text: string, hasFiles = false): string =>
    renderToStaticMarkup(
      <MemoryRouter>
        <ScheduleButton
          text={text}
          hasFiles={hasFiles}
          getDraft={() => ({ room: 'channel:c1', text, hasFiles, replyToId: null, mentionRoleIds: [] })}
          onScheduled={noop}
        />
      </MemoryRouter>
    )

  it('só aparece com algo no campo; com arquivo, desligado e com o motivo', () => {
    expect(button('  ')).toBe('')
    expect(button('oi')).toContain('aria-disabled="false"')
    const blocked = button('oi', true)
    expect(blocked).toContain('aria-disabled="true"')
    expect(blocked).toContain('some em 24 horas')
  })
})
