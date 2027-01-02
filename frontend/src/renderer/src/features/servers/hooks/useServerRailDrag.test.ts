import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RailLayoutItem } from '../lib/serverRailLayout'

const saveLayoutMock = vi.fn()
const toastErrorMock = vi.fn()

vi.mock('../api/serverLayout', () => ({
  getServerLayout: vi.fn(async () => []),
  saveServerLayout: (...args: unknown[]) => saveLayoutMock(...args)
}))

vi.mock('../../../shared/store/toastStore', () => ({
  showToast: { error: (...args: unknown[]) => toastErrorMock(...args) }
}))

vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: { getState: () => ({ accessToken: 'tok' }) }
}))

const { useServerLayoutStore } = await import('../store/serverLayoutStore')
const {
  commitRailLayout,
  completeRailDrag,
  computeNextRailHover,
  executeRailDrop,
  railScroller,
  readRailEntryRects,
  setRailPageDragging
} = await import('./useServerRailDrag')

beforeEach(() => {
  saveLayoutMock.mockReset()
  toastErrorMock.mockReset()
  useServerLayoutStore.getState().reset()
})

describe('commitRailLayout & executeRailDrop', () => {
  const items: RailLayoutItem[] = [
    { kind: 'server', server_id: 's1' },
    { kind: 'server', server_id: 's2' },
    { kind: 'folder', id: 'f1', name: 'Jogos', server_ids: ['s3'] }
  ]

  it('commitRailLayout salva e em caso de erro mostra toast e restaura estado', async () => {
    saveLayoutMock.mockImplementationOnce(async (x: RailLayoutItem[]) => x)
    await commitRailLayout(items)
    expect(useServerLayoutStore.getState().items).toEqual(items)

    saveLayoutMock.mockRejectedValueOnce(new Error('rede'))
    await commitRailLayout([{ kind: 'server', server_id: 's2' }])
    expect(toastErrorMock).toHaveBeenCalledWith('Não foi possível salvar a ordem dos servidores.')
    expect(useServerLayoutStore.getState().items).toEqual(items)
  })

  it('executeRailDrop ignora entradas nulas e drops sem efeito', () => {
    expect(executeRailDrop(items, null, null)).toBeNull()
    expect(
      executeRailDrop(
        items,
        { kind: 'server', serverId: 's1', folderId: null },
        { scope: 'top', topIndex: 1, zone: 'before', targetId: 's2' }
      )
    ).toBeNull()
    expect(saveLayoutMock).not.toHaveBeenCalled()
  })

  it('criar pasta por arrasto nasce expandida e NÃO abre folderModal', () => {
    saveLayoutMock.mockImplementationOnce(async (x: RailLayoutItem[]) => x)
    const msg = executeRailDrop(
      items,
      { kind: 'server', serverId: 's1', folderId: null },
      { scope: 'top', topIndex: 1, zone: 'inside', targetId: 's2' }
    )
    expect(msg).toContain('Pasta criada')
    expect(saveLayoutMock).toHaveBeenCalledTimes(1)
    const created = useServerLayoutStore.getState().items[0]
    expect(created).toMatchObject({ kind: 'folder', server_ids: ['s2', 's1'] })
    if (created?.kind === 'folder') {
      expect(useServerLayoutStore.getState().collapsedFolders[created.id]).toBe(false)
    }
    expect(useServerLayoutStore.getState().folderModal).toBeNull()
  })

  it('soltar servidor dentro de pasta recolhida expande a pasta automaticamente', () => {
    useServerLayoutStore.getState().setFolderCollapsed('f1', true)
    saveLayoutMock.mockImplementationOnce(async (x: RailLayoutItem[]) => x)
    const msg = executeRailDrop(
      items,
      { kind: 'server', serverId: 's1', folderId: null },
      { scope: 'top', topIndex: 2, zone: 'inside', targetId: 'f1' }
    )
    expect(msg).toContain('Jogos')
    expect(useServerLayoutStore.getState().collapsedFolders.f1).toBe(false)
  })
})

describe('readRailEntryRects', () => {
  it('subtrai o shiftPx aplicado para evitar feedback loop e tremedeira', () => {
    const memberEl = {
      dataset: { railMember: 's3', railMemberIndex: '0' },
      getBoundingClientRect: () => ({ top: 185, bottom: 233 })
    }
    const headerEl = {
      getBoundingClientRect: () => ({ top: 115, bottom: 163 })
    }
    const serverEl = {
      dataset: { railEntry: 'server', railId: 's1', railIndex: '0' },
      getBoundingClientRect: () => ({ top: 45, bottom: 93 })
    }
    const folderEl = {
      dataset: { railEntry: 'folder', railId: 'f1', railIndex: '1', railCollapsed: 'false' },
      getBoundingClientRect: () => ({ top: 115, bottom: 245 }),
      querySelector: (sel: string) => (sel === '[data-rail-folder-header]' ? headerEl : null),
      querySelectorAll: (sel: string) => (sel === '[data-rail-member]' ? [memberEl] : [])
    }
    const scroller = {
      querySelectorAll: (sel: string) => (sel === '[data-rail-entry]' ? [serverEl, folderEl] : [])
    } as unknown as HTMLElement

    const rects = readRailEntryRects(scroller, { top: { s1: -5, f1: 5 }, members: { s3: 5 } })
    expect(rects).toEqual([
      { kind: 'server', id: 's1', topIndex: 0, top: 50, bottom: 98 },
      {
        kind: 'folder',
        id: 'f1',
        topIndex: 1,
        top: 110,
        bottom: 240,
        collapsed: false,
        headerBottom: 158,
        members: [{ serverId: 's3', memberIndex: 0, top: 175, bottom: 223 }]
      }
    ])
    expect(readRailEntryRects(null, { top: {}, members: {} })).toEqual([])
  })
})

describe('computeNextRailHover / completeRailDrag / setRailPageDragging', () => {
  const items: RailLayoutItem[] = [
    { kind: 'server', server_id: 's1' },
    { kind: 'server', server_id: 's2' }
  ]

  it('limpa alvo fora da lista, evita setState repetido e calcula shifts ao entrar em novo alvo', () => {
    const empty = { top: {}, members: {} }
    const s1 = { kind: 'server' as const, serverId: 's1', folderId: null }
    const s1El = {
      dataset: { railEntry: 'server', railId: 's1', railIndex: '0' },
      getBoundingClientRect: () => ({ top: 0, bottom: 48 })
    }
    const s2El = {
      dataset: { railEntry: 'server', railId: 's2', railIndex: '1' },
      getBoundingClientRect: () => ({ top: 56, bottom: 104 })
    }
    const scroller = {
      getBoundingClientRect: () => ({ left: 0, right: 72, top: 0, bottom: 300 }),
      querySelectorAll: (sel: string) => (sel === '[data-rail-entry]' ? [s1El, s2El] : [])
    } as unknown as HTMLElement

    const inside = computeNextRailHover(items, s1, scroller, 36, 100, null, empty)
    expect(inside.changed).toBe(true)
    expect(inside.target).toEqual({ scope: 'top', topIndex: 1, zone: 'after', targetId: 's2' })
    expect(inside.shifts).toEqual({ top: { s2: -5 }, members: {} })

    const same = computeNextRailHover(items, s1, scroller, 36, 100, inside.target, inside.shifts)
    expect(same.changed).toBe(false)

    const outside = computeNextRailHover(items, s1, scroller, 300, 100, inside.target, inside.shifts)
    expect(outside).toEqual({ target: null, shifts: empty, peekId: null, changed: true })
  })

  it('usa o y limitado à área visível do scroller (não seleciona item clipado fora da lista)', () => {
    const empty = { top: {}, members: {} }
    const s3 = { kind: 'server' as const, serverId: 's3', folderId: null }
    const list: RailLayoutItem[] = [
      { kind: 'server', server_id: 's1' },
      { kind: 'server', server_id: 's2' },
      { kind: 'server', server_id: 's3' }
    ]
    const hiddenEl = {
      dataset: { railEntry: 'server', railId: 's1', railIndex: '0' },
      getBoundingClientRect: () => ({ top: 20, bottom: 68 })
    }
    const visibleEl = {
      dataset: { railEntry: 'server', railId: 's2', railIndex: '1' },
      getBoundingClientRect: () => ({ top: 80, bottom: 128 })
    }
    const scroller = {
      getBoundingClientRect: () => ({ left: 0, right: 72, top: 100, bottom: 300 }),
      querySelectorAll: (sel: string) => (sel === '[data-rail-entry]' ? [hiddenEl, visibleEl] : [])
    } as unknown as HTMLElement

    // Ponteiro em y=30 (acima do topo visível y=100): deve limitar para y=101 (sobre s2, não s1)
    const clamped = computeNextRailHover(list, s3, scroller, 36, 30, null, empty)
    expect(clamped.target).toEqual({ scope: 'top', topIndex: 1, zone: 'inside', targetId: 's2' })
  })

  it('a área visível do arrasto é a que rola (data-rail-scroll); sem ela, a própria lista', () => {
    const scroll = {} as HTMLElement
    const list = {} as HTMLElement
    const press = (found: Record<string, HTMLElement>): Element =>
      ({ closest: (sel: string) => found[sel] ?? null }) as unknown as Element

    expect(railScroller(press({ '[data-rail-scroll]': scroll, '[data-dnd="rail-list"]': list }))).toBe(scroll)
    expect(railScroller(press({ '[data-dnd="rail-list"]': list }))).toBe(list)
    expect(railScroller(press({}))).toBeNull()
  })

  it('completeRailDrag e setRailPageDragging atualizam cursor/seleção e executam drop quando pedido', () => {
    const body = { style: { userSelect: '', cursor: '' } }
    vi.stubGlobal('document', { body })
    try {
      setRailPageDragging(true)
      expect(body.style).toEqual({ userSelect: 'none', cursor: 'grabbing' })

      expect(completeRailDrag(items, { kind: 'server', serverId: 's1', folderId: null }, null, false)).toBeNull()
      expect(body.style).toEqual({ userSelect: '', cursor: '' })

      saveLayoutMock.mockImplementationOnce(async (x: RailLayoutItem[]) => x)
      const msg = completeRailDrag(
        items,
        { kind: 'server', serverId: 's1', folderId: null },
        { scope: 'top', topIndex: 1, zone: 'after', targetId: 's2' },
        true
      )
      expect(msg).toBe('Ordem atualizada.')
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
