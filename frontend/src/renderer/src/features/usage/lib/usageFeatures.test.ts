import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APP_FEATURES } from './usageFeatures'

const catalog = readFileSync(join(__dirname, '../../../../../../../backend/internal/usageobs/catalog.go'), 'utf8')

describe('lista fechada de funções', () => {
  it('é a mesma do servidor: nome só de um lado nunca seria contado', () => {
    const fromApp = [...catalog.matchAll(/\{Key: "(\w+)", Source: FromApp/g)].map((m) => m[1])
    expect([...APP_FEATURES].sort()).toEqual(fromApp.sort())
  })
})
