import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { APP_ICON_IDS, DEFAULT_APP_ICON, parseAppIconId } from './appIcons'

const FRONTEND = path.resolve(__dirname, '../..')

describe('ícones do app', () => {
  it('só aceita id do catálogo', () => {
    expect(parseAppIconId('neon')).toBe('neon')
    for (const raw of ['../../etc', '', null, undefined, 3, ['neon']]) expect(parseAppIconId(raw)).toBeNull()
  })

  it('cada id tem os arquivos gerados, e não sobra arquivo sem id', () => {
    const assets = path.join(FRONTEND, 'src/renderer/src/assets/app-icons')
    expect(readdirSync(assets).sort()).toEqual(APP_ICON_IDS.flatMap((id) => [`${id}-32.png`, `${id}.svg`]).sort())
    const resources = path.join(FRONTEND, 'resources/app-icons')
    const variants = APP_ICON_IDS.filter((id) => id !== DEFAULT_APP_ICON)
    expect(readdirSync(resources).sort()).toEqual([...variants].sort())
    for (const id of variants) {
      for (const file of ['icon.png', 'tray.png', 'tray-2x.png']) {
        expect(existsSync(path.join(resources, id, file)), `${id}/${file}`).toBe(true)
      }
    }
  })
})
