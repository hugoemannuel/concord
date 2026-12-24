import { beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot())
vi.mock('../api/interactions', () => ({ listRoomCommands: vi.fn(async () => []) }))

import { MUSIC_COMMANDS } from '../../music/lib/music'
import { useCommandFormStore } from '../store/commandFormStore'
import { useCommandStore } from '../store/commandStore'
import { useCommandMenu, type CommandMenu } from './useCommandMenu'

const ROOM = 'channel:c1'
const setText = vi.fn()
const focusInput = vi.fn()

function menu(draft: string, hidden = false): CommandMenu {
  let out: CommandMenu | null = null
  function Probe(): null {
    out = useCommandMenu({ room: ROOM, listId: 'l', draft, builtins: MUSIC_COMMANDS, hidden, setText, focusInput })
    return null
  }
  renderToStaticMarkup(<Probe />)
  return out!
}
const form = (): string | undefined => useCommandFormStore.getState().byRoom[ROOM]?.command.name

describe('useCommandMenu', () => {
  beforeEach(() => {
    setText.mockReset()
    focusInput.mockReset()
    useCommandFormStore.getState().reset()
    useCommandStore.setState({
      byRoom: {
        [ROOM]: [
          { id: 'b1', username: 'd', display_name: 'Dado', commands: [{ name: 'rolar', description: '' }] }
        ]
      }
    })
  })

  it('comando de bot: limpa o campo e abre o preenchimento', () => {
    menu('/rol').pickHighlighted()
    expect(setText).toHaveBeenCalledWith('')
    expect(form()).toBe('rolar')
  })

  it('comando do Maestro: completa o texto, como sempre', () => {
    menu('/pl').pickHighlighted()
    expect(setText).toHaveBeenCalledWith('/play ')
    expect(focusInput).toHaveBeenCalled()
    expect(form()).toBeUndefined()
  })

  it('escrever "/rolar " também abre; texto comum não', () => {
    menu('/rolar').onInput('/rolar')
    expect(form()).toBeUndefined()
    menu('/rolar').onInput('/rolar ')
    expect(form()).toBe('rolar')
  })

  it('com o @ aberto a lista não aparece', () => {
    expect(menu('/').count).toBe(5)
    expect(menu('/', true).count).toBe(0)
  })
})
