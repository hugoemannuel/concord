import { join } from 'path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  handlers: {} as Record<string, (...a: unknown[]) => unknown>,
  files: {} as Record<string, string>,
  writeError: false
}))

vi.mock('electron', () => ({
  app: { getPath: () => '/tmp/concord-prefs-teste' },
  ipcMain: {
    handle: (ch: string, fn: (...a: unknown[]) => unknown) => {
      h.handlers[ch] = fn
    }
  }
}))

vi.mock('fs', () => ({
  readFileSync: (path: string) => {
    if (!(path in h.files)) throw new Error('sem arquivo')
    return h.files[path]
  }
}))

vi.mock('fs/promises', () => ({
  writeFile: async (path: string, data: string) => {
    if (h.writeError) throw new Error('disco cheio')
    h.files[path] = data
  }
}))

import {
  parseAutoUpdatePref,
  readAutoUpdateEnabled,
  registerAutoUpdatePref,
  writeAutoUpdateEnabled
} from './autoUpdatePref'

// Com join, como no app: no Windows o separador é outro.
const PREFS = join('/tmp/concord-prefs-teste', 'update-prefs.json')
const win = { webContents: { id: 1 } }

describe('parseAutoUpdatePref', () => {
  it('só aceita objeto com autoInstall === true; o resto cai no padrão (desligado)', () => {
    expect(parseAutoUpdatePref({ autoInstall: true })).toBe(true)
    expect(parseAutoUpdatePref({ autoInstall: false })).toBe(false)
    expect(parseAutoUpdatePref({})).toBe(false)
    expect(parseAutoUpdatePref({ autoInstall: 'true' })).toBe(false)
    expect(parseAutoUpdatePref(null)).toBe(false)
    expect(parseAutoUpdatePref(true)).toBe(false)
  })
})

describe('readAutoUpdateEnabled / writeAutoUpdateEnabled', () => {
  beforeEach(() => {
    h.files = {}
    h.writeError = false
  })

  it('sem arquivo ou JSON inválido: desligada por padrão', () => {
    expect(readAutoUpdateEnabled()).toBe(false)
    h.files[PREFS] = '{invalido'
    expect(readAutoUpdateEnabled()).toBe(false)
  })

  it('grava e lê o valor escolhido', async () => {
    await writeAutoUpdateEnabled(true)
    expect(readAutoUpdateEnabled()).toBe(true)
    await writeAutoUpdateEnabled(false)
    expect(readAutoUpdateEnabled()).toBe(false)
  })

  it('erro ao gravar não derruba o fluxo', async () => {
    h.writeError = true
    await expect(writeAutoUpdateEnabled(true)).resolves.toBeUndefined()
  })
})

describe('registerAutoUpdatePref', () => {
  beforeEach(() => {
    h.handlers = {}
    h.files = {}
    h.writeError = false
  })

  it('devolve null quando a instalação não suporta atualização automática', () => {
    const pref = registerAutoUpdatePref(() => win as never, () => false)
    expect(pref.enabled()).toBe(false)
    expect(h.handlers['update:auto-install']()).toBeNull()
    expect(h.handlers['update:set-auto-install']({ sender: win.webContents }, true)).toBeNull()
    expect(pref.enabled()).toBe(false)
  })

  it('lê o valor salvo, recusa remetente/tipo inválido e persiste alterações', () => {
    h.files[PREFS] = JSON.stringify({ autoInstall: true })
    const pref = registerAutoUpdatePref(() => win as never, () => true)
    expect(pref.enabled()).toBe(true)
    expect(h.handlers['update:auto-install']()).toBe(true)

    expect(h.handlers['update:set-auto-install']({ sender: {} }, false)).toBeNull()
    expect(h.handlers['update:set-auto-install']({ sender: win.webContents }, 'sim')).toBeNull()
    expect(pref.enabled()).toBe(true)

    expect(h.handlers['update:set-auto-install']({ sender: win.webContents }, false)).toBe(false)
    expect(pref.enabled()).toBe(false)
    expect(h.handlers['update:auto-install']()).toBe(false)
    expect(JSON.parse(h.files[PREFS])).toEqual({
      autoInstall: false
    })
  })
})
