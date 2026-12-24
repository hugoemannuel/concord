import { beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot())
vi.mock('react-dom', async (original) => ({
  ...(await original<typeof import('react-dom')>()),
  createPortal: (node: React.ReactNode) => node
}))
vi.mock('../../call/lib/noiseSuppression', () => ({ openMicrophone: vi.fn() }))
vi.mock('../../call/lib/rtc', () => ({}))
vi.mock('../../../app/router', () => ({
  default: { navigate: vi.fn(), state: { location: { pathname: '/' } } },
  router: { navigate: vi.fn(), state: { location: { pathname: '/' } } }
}))
vi.mock('../../music/components/MaestroAvatar', () => ({ default: () => <i data-maestro="" /> }))

import { MUSIC_COMMANDS } from '../../music/lib/music'
import { TTS_SUGGESTION } from '../../tts/lib/ttsCommand'
import { botMenuCommands, builtinMenuCommands } from '../lib/commandMenu'
import type { BotCommand } from '../lib/types'
import { useCommandFormStore } from '../store/commandFormStore'
import { useInteractionStore } from '../store/interactionStore'
import BotsHost from './BotsHost'
import CommandGate from './CommandGate'
import CommandMenu from './CommandMenu'

vi.stubGlobal('document', { body: null })
const ROOM = 'channel:c1'
const bot = { id: 'b1', display_name: 'Dado' }
const command: BotCommand = {
  name: 'rolar',
  description: 'Rola um dado',
  options: [
    { name: 'lados', description: 'Quantos lados', type: 'integer', required: true, min: 2, max: 100 },
    { name: 'quem', description: 'Quem rola', type: 'user' },
    { name: 'segredo', description: '', type: 'boolean' }
  ]
}
const gate = (): string =>
  renderToStaticMarkup(
    <CommandGate room={ROOM} serverId="s1" inputRef={{ current: null }}>
      <p>campo de mensagem</p>
    </CommandGate>
  )

describe('CommandGate', () => {
  beforeEach(() => useCommandFormStore.getState().reset())

  it('sem comando, o campo de mensagem de sempre', () => {
    expect(gate()).toBe('<p>campo de mensagem</p>')
  })

  it('com comando: um campo por opção, com rótulo, tipo e obrigatório', () => {
    useCommandFormStore.getState().open(ROOM, bot, command)
    const html = gate()
    expect(html).not.toContain('campo de mensagem')
    expect(html).toContain('/rolar')
    expect(html).toContain('Quantos lados · Número inteiro, de 2 a 100')
    expect(html.match(/>obrigatório</g)).toHaveLength(1)
    expect(html).toMatch(/<input[^>]*data-option="lados"[^>]*inputMode="numeric"/)
    expect(html).toMatch(/<input[^>]*role="combobox"[^>]*data-option="quem"/)
    expect(html).toMatch(/role="group"[^>]*>(?:(?!<\/div>).)*Sim(?:(?!<\/div>).)*Não/)
    expect(html).toContain('Usar comando')
  })

  it('o erro fica no campo certo, ligado a ele', async () => {
    useCommandFormStore.getState().open(ROOM, bot, command)
    await useCommandFormStore.getState().submit(ROOM)
    const html = gate()
    const id = /<input[^>]*id="([^"]+)"[^>]*data-option="lados"/.exec(html)?.[1]
    expect(html).toMatch(/data-option="lados"[^>]*aria-invalid="true"/)
    expect(html).toContain(`<p id="${id}-erro"`)
    expect(html.match(/Preencha este campo\./g)).toHaveLength(1)
  })
})

describe('CommandMenu', () => {
  it('agrupa por bot, com um título por grupo', () => {
    const items = [
      ...botMenuCommands([{ ...bot, username: 'dado', commands: [command, { name: 'parar', description: 'Para' }] }]),
      ...builtinMenuCommands([...MUSIC_COMMANDS, TTS_SUGGESTION])
    ]
    const html = renderToStaticMarkup(
      <CommandMenu listId="l" items={items} highlight={0} onPick={() => {}} onHighlight={() => {}} />
    )
    expect(html.match(/role="option"/g)).toHaveLength(7)
    expect(html.match(/role="presentation"/g)).toHaveLength(3)
    expect(html).toContain('/rolar &lt;lados&gt; [quem] [segredo]')
    expect(html).toContain('data-maestro')
  })
})

describe('modal de bot', () => {
  it('título, campos e o aviso de para quem vai', () => {
    expect(renderToStaticMarkup(<BotsHost />)).toBe('')
    useInteractionStore.setState({
      modal: {
        interactionId: 'i', room: ROOM, bot, customId: 'f', title: 'Conte mais', status: 'idle',
        error: 'O bot não respondeu.', fieldErrors: { nome: 'Muito curto' },
        fields: [
          { id: 'nome', label: 'Nome', required: true, max_length: 20 },
          { id: 'texto', label: 'Texto', style: 'long' }
        ]
      }
    })
    const html = renderToStaticMarkup(<BotsHost />)
    expect(html).toContain('Conte mais')
    expect(html).toMatch(/<input[^>]*name="nome"[^>]*maxLength="20"/)
    expect(html).toMatch(/<textarea[^>]*name="texto"/)
    expect(html).toContain('Muito curto')
    expect(html).toContain('O bot não respondeu.')
    expect(html).toContain('Nunca escreva senhas')
  })
})
