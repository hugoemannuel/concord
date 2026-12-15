import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BrowserWindow, ContextMenuParams, MenuItemConstructorOptions } from 'electron'

const electron = vi.hoisted(() => ({
  popup: vi.fn(),
  build: vi.fn(),
  writeText: vi.fn()
}))
vi.mock('electron', () => ({
  Menu: { buildFromTemplate: electron.build },
  clipboard: { writeText: electron.writeText }
}))

import { attachContextMenu } from './contextMenuHost'

const editFlags = { canCut: true, canCopy: true, canPaste: true, canSelectAll: true }

function setup(): {
  open: (params: Partial<ContextMenuParams>) => MenuItemConstructorOptions[]
  contents: {
    replaceMisspelling: ReturnType<typeof vi.fn>
    session: { addWordToSpellCheckerDictionary: ReturnType<typeof vi.fn> }
  }
  openLink: ReturnType<typeof vi.fn>
} {
  let listener: (event: unknown, params: unknown) => void = () => {}
  const contents = {
    on: (_name: string, cb: typeof listener) => {
      listener = cb
    },
    replaceMisspelling: vi.fn(),
    session: { addWordToSpellCheckerDictionary: vi.fn() }
  }
  const openLink = vi.fn()
  attachContextMenu({ webContents: contents } as unknown as BrowserWindow, openLink)
  return {
    contents,
    openLink,
    open: (params) => {
      electron.build.mockClear()
      listener({}, { selectionText: '', linkURL: '', isEditable: false, editFlags, ...params })
      return electron.build.mock.calls[0]?.[0] ?? []
    }
  }
}

const click = (items: MenuItemConstructorOptions[], label: string): void => {
  const item = items.find((i) => i.label === label)
  ;(item?.click as () => void)()
}

beforeEach(() => {
  electron.popup.mockClear()
  electron.writeText.mockClear()
  electron.build.mockReturnValue({ popup: electron.popup })
})

describe('attachContextMenu', () => {
  it('clicar na sugestão troca a palavra; adicionar grava no dicionário', () => {
    const { open, contents } = setup()
    const items = open({
      isEditable: true,
      misspelledWord: 'voçe',
      dictionarySuggestions: ['você']
    })
    click(items, 'você')
    expect(contents.replaceMisspelling).toHaveBeenCalledWith('você')
    click(items, 'Adicionar ao dicionário')
    expect(contents.session.addWordToSpellCheckerDictionary).toHaveBeenCalledWith('voçe')
    expect(electron.popup).toHaveBeenCalledOnce()
  })

  it('sem sugestões: item desabilitado, sem ação; papéis do Electron continuam', () => {
    const { open } = setup()
    const items = open({ isEditable: true, misspelledWord: 'xqzw', dictionarySuggestions: [] })
    expect(items[0]).toEqual({ label: 'Sem sugestões', enabled: false })
    expect(items).toContainEqual({ type: 'separator' })
    expect(items).toContainEqual({ label: 'Colar', role: 'paste', enabled: true })
  })

  it('link: copiar vai para a área de transferência, abrir chama openLink', () => {
    const { open, openLink } = setup()
    const items = open({ linkURL: 'https://x.com/a' })
    click(items, 'Copiar link')
    expect(electron.writeText).toHaveBeenCalledWith('https://x.com/a')
    click(items, 'Abrir no navegador')
    expect(openLink).toHaveBeenCalledWith('https://x.com/a')
  })

  it('nada para mostrar: não abre menu', () => {
    const { open } = setup()
    open({})
    expect(electron.build).not.toHaveBeenCalled()
  })
})
