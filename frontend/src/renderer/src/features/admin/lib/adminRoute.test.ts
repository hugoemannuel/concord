import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import {
  accessFailure,
  ADMIN_PANEL_ID,
  adminTabId,
  adminTabPath,
  findAdminTab,
  serverLink,
  userLink
} from './adminRoute'

describe('endereços do painel', () => {
  it('aba, conta e servidor abertos pela URL', () => {
    expect(adminTabPath('auditoria')).toBe('/admin/auditoria')
    expect(userLink('u 1')).toBe('/admin/usuarios?conta=u+1')
    expect(serverLink('s1')).toBe('/admin/servidores?servidor=s1')
  })
  it('ids do DOM próprios do painel', () => {
    expect(ADMIN_PANEL_ID).toBe('admin-panel')
    expect(adminTabId('usuarios')).toBe('admin-tab-usuarios')
  })
  it('acha a aba pelo id; desconhecida ou sem id, nada', () => {
    const tabs = [{ id: 'a' }, { id: 'b' }]
    expect(findAdminTab(tabs, 'b')).toEqual({ id: 'b' })
    expect(findAdminTab(tabs, 'x')).toBeUndefined()
    expect(findAdminTab(tabs, undefined)).toBeUndefined()
  })
})

describe('accessFailure', () => {
  it('404 e 403 viram "não encontrada" (não revela o painel)', () => {
    expect(accessFailure(new ApiError(404, 'x'))).toBe('not-found')
    expect(accessFailure(new ApiError(403, 'x'))).toBe('not-found')
  })
  it('rede ou outro erro dá para tentar de novo', () => {
    expect(accessFailure(new ApiError(0, 'Request timed out'))).toBe('error')
    expect(accessFailure(new ApiError(500, 'x'))).toBe('error')
    expect(accessFailure(new TypeError('Failed to fetch'))).toBe('error')
  })
})
