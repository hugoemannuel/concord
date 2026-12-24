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
import { componentRows, type SelectView } from '../lib/componentView'
import type { CommandFormControls } from '../hooks/useCommandForm'
import BotSelectList from './BotSelectList'
import CommandGate from './CommandGate'
import CommandMenu from './CommandMenu'
import OptionPickerList from './OptionPickerList'

vi.stubGlobal('document', { body: null })
vi.stubGlobal('window', { innerWidth: 1280, innerHeight: 800 })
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
    expect(html).toMatch(/<input[^>]*maxLength="20"[^>]*name="nome"/)
    expect(html).toMatch(/<textarea[^>]*name="texto"/)
    expect(html).toContain('Muito curto')
    expect(html).toContain('O bot não respondeu.')
    expect(html).toContain('Nunca escreva senhas')
  })
})

describe('OptionPickerList', () => {
  const list = (kind: string, item: object | null): string =>
    renderToStaticMarkup(
      <OptionPickerList
        controls={
          { listId: 'l', picker: { kind, option: { name: 'quem' }, items: item ? [item] : [], highlight: 0 } } as unknown as CommandFormControls
        }
      />
    )

  it('pessoa com o @, canal, cargo com a cor e escolha', () => {
    expect(list('user', { value: 'u', label: 'Ana', detail: 'ana' })).toContain('@ana')
    expect(list('channel', { value: 'c', label: 'geral' })).toContain('<svg')
    expect(list('role', { value: 'r', label: 'Mod', color: '#ff0000' })).toContain('background:#ff0000')
    expect(list('role', { value: 'r', label: 'Mod' })).toContain('background:transparent')
    expect(list('choice', { value: 1, label: 'Azul' })).not.toContain('<svg')
  })

  it('nada encontrado: avisa em vez de sumir', () => {
    expect(list('user', null)).toContain('Nada encontrado')
    expect(renderToStaticMarkup(<OptionPickerList controls={{ picker: null } as CommandFormControls} />)).toBe('')
  })
})

describe('BotSelectList', () => {
  const view = (max: number): SelectView =>
    componentRows([
      {
        type: 1,
        components: [
          {
            type: 3, custom_id: 's', max_values: max, placeholder: 'Cores',
            options: [{ label: 'Azul', value: 'a', description: 'Calma' }, { label: 'Verde', value: 'g' }]
          }
        ]
      }
    ])[0][0] as SelectView
  const anchor = { getBoundingClientRect: () => ({ top: 0, bottom: 40, left: 0, right: 300, width: 300 }) } as HTMLElement
  const html = (max: number, selected: string[]): string =>
    renderToStaticMarkup(
      <BotSelectList view={view(max)} selected={selected} anchor={anchor} onConfirm={() => {}} onClose={() => {}} />
    )

  it('uma escolha: sem botão de confirmar', () => {
    const out = html(1, ['g'])
    expect(out).toContain('aria-label="Cores"')
    expect(out).toContain('Calma')
    expect(out.match(/aria-selected="true"/g)).toHaveLength(1)
    expect(out).not.toContain('Confirmar')
  })

  it('várias: conta, e só confirma com o mínimo', () => {
    expect(html(2, ['a'])).toContain('1 de 2')
    expect(html(2, ['a'])).toContain('aria-multiselectable="true"')
    expect(html(2, [])).toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*Confirmar/)
  })
})
