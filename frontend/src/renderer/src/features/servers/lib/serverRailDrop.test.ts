import { describe, expect, it } from 'vitest'
import type { RailLayoutItem } from './serverRailLayout'
import {
  applyRailDrop,
  computeRailHover,
  computeRailShifts,
  isSameDragSource,
  railAnnouncement,
  railDragPointInList,
  railDropActionKind,
  railPeekCandidate,
  resolveRailDrop,
  sameRailLayout,
  sameRailTarget,
  type RailDragSource,
  type RailDropTarget,
  type RailEntryRect
} from './serverRailDrop'

const ENTRIES: RailEntryRect[] = [
  { kind: 'server', topIndex: 0, id: 's1', top: 100, bottom: 148 },
  { kind: 'server', topIndex: 1, id: 's2', top: 156, bottom: 204 },
  { kind: 'folder', topIndex: 2, id: 'f1', top: 212, bottom: 260, collapsed: true },
  {
    kind: 'folder',
    topIndex: 3,
    id: 'f2',
    top: 268,
    bottom: 430,
    collapsed: false,
    headerBottom: 316,
    members: [
      { serverId: 's3', memberIndex: 0, top: 324, bottom: 372 },
      { serverId: 's4', memberIndex: 1, top: 380, bottom: 428 }
    ]
  }
]

const BASE_LAYOUT: RailLayoutItem[] = [
  { kind: 'server', server_id: 's1' },
  { kind: 'server', server_id: 's2' },
  { kind: 'folder', id: 'f1', name: 'Jogos', server_ids: ['s5'] },
  { kind: 'folder', id: 'f2', name: 'Trabalho', server_ids: ['s3', 's4'] }
]

const srv1: RailDragSource = { kind: 'server', serverId: 's1', folderId: null }
const srv3: RailDragSource = { kind: 'server', serverId: 's3', folderId: 'f2' }
const fld1: RailDragSource = { kind: 'folder', folderId: 'f1' }

describe('isSameDragSource / sameRailTarget / sameRailLayout', () => {
  it('compara origens, alvos e layouts corretamente', () => {
    expect(isSameDragSource(srv1, { kind: 'server', serverId: 's1', folderId: null })).toBe(true)
    expect(isSameDragSource(srv1, fld1)).toBe(false)
    expect(isSameDragSource(fld1, { kind: 'folder', folderId: 'f1' })).toBe(true)
    expect(isSameDragSource(null, srv1)).toBe(false)

    const a: RailDropTarget = { scope: 'top', topIndex: 1, zone: 'before', targetId: 's2' }
    expect(sameRailTarget(a, { ...a })).toBe(true)
    expect(sameRailTarget(a, { ...a, zone: 'after' })).toBe(false)
    expect(sameRailTarget(a, null)).toBe(false)

    const m: RailDropTarget = {
      scope: 'folder-member',
      folderId: 'f2',
      memberIndex: 0,
      zone: 'before',
      targetId: 's3'
    }
    expect(sameRailTarget(m, { ...m })).toBe(true)
    expect(sameRailTarget(m, { ...m, memberIndex: 1 })).toBe(false)
    expect(sameRailTarget(a, m)).toBe(false)

    expect(sameRailLayout(BASE_LAYOUT, [...BASE_LAYOUT])).toBe(true)
    expect(sameRailLayout(BASE_LAYOUT, BASE_LAYOUT.slice(1))).toBe(false)
    expect(
      sameRailLayout(
        [{ kind: 'folder', id: 'f1', name: 'A', server_ids: ['s1'] }],
        [{ kind: 'folder', id: 'f1', name: 'A', server_ids: ['s2'] }]
      )
    ).toBe(false)
  })
})

describe('railDragPointInList', () => {
  const rect = { left: 0, right: 72, top: 80, bottom: 500 }

  it('aceita pontos dentro da lista e na margem lateral; limita y e recusa longe da barra', () => {
    expect(railDragPointInList(36, 200, rect)).toEqual({ x: 36, y: 200 })
    expect(railDragPointInList(120, 200, rect)).toEqual({ x: 120, y: 200 })
    expect(railDragPointInList(36, 10, rect)).toEqual({ x: 36, y: 81 })
    expect(railDragPointInList(36, 700, rect)).toEqual({ x: 36, y: 499 })
    expect(railDragPointInList(180, 200, rect)).toBeNull()
    expect(railDragPointInList(-90, 200, rect)).toBeNull()
  })
})

describe('computeRailHover — cobertura contínua sem zonas mortas', () => {
  it('acima do primeiro e abaixo do último retornam before/after contínuos', () => {
    expect(computeRailHover(srv3, 40, ENTRIES)).toEqual({
      scope: 'top',
      topIndex: 0,
      zone: 'before',
      targetId: 's1'
    })
    expect(computeRailHover(srv1, 520, ENTRIES)).toEqual({
      scope: 'top',
      topIndex: 3,
      zone: 'after',
      targetId: 'f2'
    })
    expect(computeRailHover(srv1, 40, ENTRIES)).toBeNull()
    expect(computeRailHover(srv1, 200, [])).toBeNull()
  })

  it('no vão entre dois itens escolhe after do de cima ou before do de baixo pelo meio do vão', () => {
    // Vão entre s1 (148) e s2 (156): meio é 152
    expect(computeRailHover(srv3, 150, ENTRIES)).toEqual({
      scope: 'top',
      topIndex: 0,
      zone: 'after',
      targetId: 's1'
    })
    expect(computeRailHover(srv3, 154, ENTRIES)).toEqual({
      scope: 'top',
      topIndex: 1,
      zone: 'before',
      targetId: 's2'
    })
  })

  it('servidor sobre servidor usa zona central mais precisa (32%–68%) para criar pasta', () => {
    // s2 vai de 156 a 204 (altura 48). 32% = 15.36 (171.36), 68% = 32.64 (188.64)
    expect(computeRailHover(srv1, 168, ENTRIES)).toEqual({
      scope: 'top',
      topIndex: 1,
      zone: 'before',
      targetId: 's2'
    })
    expect(computeRailHover(srv1, 173, ENTRIES)).toEqual({
      scope: 'top',
      topIndex: 1,
      zone: 'inside',
      targetId: 's2'
    })
    expect(computeRailHover(srv1, 187, ENTRIES)).toEqual({
      scope: 'top',
      topIndex: 1,
      zone: 'inside',
      targetId: 's2'
    })
    expect(computeRailHover(srv1, 192, ENTRIES)).toEqual({
      scope: 'top',
      topIndex: 1,
      zone: 'after',
      targetId: 's2'
    })
  })

  it('pasta arrastada nunca vira inside e trata pasta aberta como bloco inteiro', () => {
    expect(computeRailHover(fld1, 179, ENTRIES)).toEqual({
      scope: 'top',
      topIndex: 1,
      zone: 'before',
      targetId: 's2'
    })
    expect(computeRailHover(fld1, 185, ENTRIES)).toEqual({
      scope: 'top',
      topIndex: 1,
      zone: 'after',
      targetId: 's2'
    })
    expect(computeRailHover(fld1, 236, ENTRIES)).toBeNull()
    expect(computeRailHover(fld1, 300, ENTRIES)).toEqual({
      scope: 'top',
      topIndex: 3,
      zone: 'before',
      targetId: 'f2'
    })
    expect(computeRailHover(fld1, 400, ENTRIES)).toEqual({
      scope: 'top',
      topIndex: 3,
      zone: 'after',
      targetId: 'f2'
    })
  })

  it('servidor sobre pasta recolhida usa 25%–75% para inside e ignora se já pertence a ela', () => {
    // f1: 212..260 (48px). 25% = 224, 75% = 248
    expect(computeRailHover(srv1, 220, ENTRIES)?.zone).toBe('before')
    expect(computeRailHover(srv1, 236, ENTRIES)).toEqual({
      scope: 'top',
      topIndex: 2,
      zone: 'inside',
      targetId: 'f1'
    })
    expect(computeRailHover(srv1, 252, ENTRIES)?.zone).toBe('after')
    expect(computeRailHover({ kind: 'server', serverId: 's5', folderId: 'f1' }, 236, ENTRIES)).toBeNull()
  })

  it('servidor sobre pasta aberta cobre cabeçalho, membros, vão interno e margem inferior', () => {
    // f2: top 268, headerBottom 316, s3 (324..372), s4 (380..428), bottom 430
    expect(computeRailHover(srv1, 275, ENTRIES)).toEqual({
      scope: 'top',
      topIndex: 3,
      zone: 'before',
      targetId: 'f2'
    })
    expect(computeRailHover(srv1, 300, ENTRIES)).toEqual({
      scope: 'top',
      topIndex: 3,
      zone: 'inside',
      targetId: 'f2'
    })
    expect(computeRailHover({ kind: 'server', serverId: 's4', folderId: 'f2' }, 300, ENTRIES)).toEqual({
      scope: 'folder-member',
      folderId: 'f2',
      memberIndex: 0,
      zone: 'before',
      targetId: 's3'
    })
    expect(computeRailHover(srv1, 330, ENTRIES)).toEqual({
      scope: 'folder-member',
      folderId: 'f2',
      memberIndex: 0,
      zone: 'before',
      targetId: 's3'
    })
    // Vão interno entre s3 (372) e s4 (380)
    expect(computeRailHover(srv1, 378, ENTRIES)).toEqual({
      scope: 'folder-member',
      folderId: 'f2',
      memberIndex: 1,
      zone: 'before',
      targetId: 's4'
    })
    // Margem inferior da pílula abaixo do último membro -> after da pasta inteira
    expect(computeRailHover(srv3, 429, ENTRIES)).toEqual({
      scope: 'top',
      topIndex: 3,
      zone: 'after',
      targetId: 'f2'
    })
  })
})

describe('resolveRailDrop — indicador honesto (sem mentir posição)', () => {
  it('retorna null quando o drop não muda o layout', () => {
    // s1 já está antes de s2
    const noopTop: RailDropTarget = { scope: 'top', topIndex: 1, zone: 'before', targetId: 's2' }
    expect(resolveRailDrop(BASE_LAYOUT, srv1, noopTop)).toBeNull()

    // s3 já está antes de s4 dentro de f2
    const noopMember: RailDropTarget = {
      scope: 'folder-member',
      folderId: 'f2',
      memberIndex: 1,
      zone: 'before',
      targetId: 's4'
    }
    expect(resolveRailDrop(BASE_LAYOUT, srv3, noopMember)).toBeNull()
  })

  it('mantém o alvo quando o drop realmente move o item', () => {
    const swapDown: RailDropTarget = { scope: 'top', topIndex: 1, zone: 'after', targetId: 's2' }
    expect(resolveRailDrop(BASE_LAYOUT, srv1, swapDown)).toEqual(swapDown)
    expect(applyRailDrop(BASE_LAYOUT, srv1, swapDown, () => 'u').items.slice(0, 2)).toEqual([
      { kind: 'server', server_id: 's2' },
      { kind: 'server', server_id: 's1' }
    ])
  })
})

describe('applyRailDrop', () => {
  it('cria pasta ao soltar servidor sobre servidor e adiciona à pasta existente', () => {
    const resCreate = applyRailDrop(
      BASE_LAYOUT,
      srv1,
      { scope: 'top', topIndex: 1, zone: 'inside', targetId: 's2' },
      () => 'new-f'
    )
    expect(resCreate.createdFolderId).toBe('new-f')
    expect(resCreate.items[0]).toEqual({
      kind: 'folder',
      id: 'new-f',
      name: 'Pasta de servidores',
      server_ids: ['s2', 's1']
    })

    const resAdd = applyRailDrop(BASE_LAYOUT, srv1, {
      scope: 'top',
      topIndex: 2,
      zone: 'inside',
      targetId: 'f1'
    })
    expect(resAdd.items[1]).toEqual({
      kind: 'folder',
      id: 'f1',
      name: 'Jogos',
      server_ids: ['s5', 's1']
    })
  })

  it('retira servidor de pasta ao soltar no topo e reordena dentro de pasta', () => {
    const outOfFolder = applyRailDrop(BASE_LAYOUT, srv3, {
      scope: 'top',
      topIndex: 3,
      zone: 'after',
      targetId: 'f2'
    })
    expect(outOfFolder.items.slice(3)).toEqual([
      { kind: 'folder', id: 'f2', name: 'Trabalho', server_ids: ['s4'] },
      { kind: 'server', server_id: 's3' }
    ])

    const reorderMember = applyRailDrop(BASE_LAYOUT, srv3, {
      scope: 'folder-member',
      folderId: 'f2',
      memberIndex: 1,
      zone: 'after',
      targetId: 's4'
    })
    expect(reorderMember.items[3]).toEqual({
      kind: 'folder',
      id: 'f2',
      name: 'Trabalho',
      server_ids: ['s4', 's3']
    })

    const moveFolderUp = applyRailDrop(BASE_LAYOUT, fld1, {
      scope: 'top',
      topIndex: 0,
      zone: 'before',
      targetId: 's1'
    })
    expect(moveFolderUp.items[0]).toMatchObject({ kind: 'folder', id: 'f1' })

    const singleFolderLayout: RailLayoutItem[] = [
      { kind: 'folder', id: 'f-one', name: 'Único', server_ids: ['s1'] },
      { kind: 'server', server_id: 's2' }
    ]
    const pullAfterSelf = applyRailDrop(
      singleFolderLayout,
      { kind: 'server', serverId: 's1', folderId: 'f-one' },
      { scope: 'top', topIndex: 0, zone: 'after', targetId: 'f-one' }
    )
    expect(pullAfterSelf.items).toEqual([
      { kind: 'server', server_id: 's1' },
      { kind: 'server', server_id: 's2' }
    ])
  })
})

describe('railPeekCandidate / computeRailShifts / railDropActionKind / railAnnouncement', () => {
  it('railPeekCandidate só ativa para servidor pairando inside em pasta recolhida externa', () => {
    const intoCollapsed: RailDropTarget = { scope: 'top', topIndex: 2, zone: 'inside', targetId: 'f1' }
    expect(railPeekCandidate(srv1, intoCollapsed, ENTRIES)).toBe('f1')
    expect(railPeekCandidate({ kind: 'server', serverId: 's5', folderId: 'f1' }, intoCollapsed, ENTRIES)).toBeNull()
    expect(railPeekCandidate(fld1, intoCollapsed, ENTRIES)).toBeNull()
    expect(
      railPeekCandidate(srv1, { scope: 'top', topIndex: 3, zone: 'inside', targetId: 'f2' }, ENTRIES)
    ).toBeNull()
  })

  it('computeRailShifts abre espaço simétrico para inserções e zera para inside/null', () => {
    expect(computeRailShifts(BASE_LAYOUT, null)).toEqual({ top: {}, members: {} })
    expect(
      computeRailShifts(BASE_LAYOUT, { scope: 'top', topIndex: 1, zone: 'inside', targetId: 's2' })
    ).toEqual({ top: {}, members: {} })
    expect(
      computeRailShifts(BASE_LAYOUT, { scope: 'top', topIndex: 1, zone: 'after', targetId: 's2' })
    ).toEqual({
      top: { s2: -5, f1: 5 },
      members: {}
    })
    expect(
      computeRailShifts(BASE_LAYOUT, {
        scope: 'folder-member',
        folderId: 'f2',
        memberIndex: 1,
        zone: 'before',
        targetId: 's4'
      })
    ).toEqual({
      top: {},
      members: { s3: -5, s4: 5 }
    })
  })

  it('railDropActionKind e railAnnouncement descrevem a ação prevista', () => {
    expect(railDropActionKind(BASE_LAYOUT, null, null)).toBeNull()
    expect(
      railDropActionKind(BASE_LAYOUT, srv1, {
        scope: 'top',
        topIndex: 1,
        zone: 'inside',
        targetId: 's2'
      })
    ).toBe('create-folder')
    expect(
      railDropActionKind(BASE_LAYOUT, srv1, {
        scope: 'top',
        topIndex: 2,
        zone: 'inside',
        targetId: 'f1'
      })
    ).toBe('add-to-folder')
    expect(
      railDropActionKind(BASE_LAYOUT, srv1, {
        scope: 'top',
        topIndex: 1,
        zone: 'after',
        targetId: 's2'
      })
    ).toBe('move')

    expect(
      railAnnouncement(BASE_LAYOUT, srv1, {
        scope: 'top',
        topIndex: 1,
        zone: 'inside',
        targetId: 's2'
      })
    ).toBe('Pasta criada com os servidores.')
    expect(
      railAnnouncement(BASE_LAYOUT, srv1, {
        scope: 'top',
        topIndex: 2,
        zone: 'inside',
        targetId: 'f1'
      })
    ).toContain('Jogos')
    expect(
      railAnnouncement(BASE_LAYOUT, srv1, {
        scope: 'top',
        topIndex: 1,
        zone: 'after',
        targetId: 's2'
      })
    ).toBe('Ordem atualizada.')
  })
})
