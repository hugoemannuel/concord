import { describe, expect, it } from 'vitest'
import { serverRowId, userRowId } from './rowIds'

describe('ids das linhas', () => {
  it('contas e servidores não se confundem', () => {
    expect(userRowId('x1')).toBe('admin-conta-x1')
    expect(serverRowId('x1')).toBe('admin-servidor-x1')
  })
})
