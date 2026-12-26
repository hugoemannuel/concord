import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { APP_FEATURES } from './usageFeatures'

const catalog = readFileSync(join(__dirname, '../../../../../backend/internal/usageobs/catalog.go'), 'utf8')

it('a lista é a do servidor: nome só de um lado nunca seria contado', () => {
  const onAndroid = [...catalog.matchAll(/\{Key: "(\w+)", Source: FromApp, Android: true/g)].map((m) => m[1])
  expect([...APP_FEATURES].sort()).toEqual(onAndroid.sort())
})
