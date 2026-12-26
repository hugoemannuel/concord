import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FEATURE_LABELS } from './usageCopy'

const catalog = readFileSync(join(__dirname, '../../../../../../../backend/internal/usageobs/catalog.go'), 'utf8')

describe('FEATURE_LABELS', () => {
  it('toda função do servidor tem nome, e só elas', () => {
    const keys = [...catalog.matchAll(/\{Key: "(\w+)"/g)].map((m) => m[1])
    expect(keys.length).toBeGreaterThan(50)
    expect(Object.keys(FEATURE_LABELS).sort()).toEqual(keys.sort())
  })
})
