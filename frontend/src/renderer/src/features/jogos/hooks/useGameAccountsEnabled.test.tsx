import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { useDotaStore } from '../../dota/store/dotaStore'
import { useRiotStore } from '../../riot/store/riotStore'
import { useGameAccountsEnabled } from './useGameAccountsEnabled'

/**
 * renderToStaticMarkup lê os seletores no estado inicial dos stores (o
 * getServerSnapshot do zustand).
 */
function enabled(riot: boolean, dota: boolean): boolean {
  Object.assign(useRiotStore.getInitialState(), {
    view: { enabled: riot, linked: false, riot_id: '', platform: 'br1', platforms: [] }
  })
  Object.assign(useDotaStore.getInitialState(), {
    view: { enabled: dota, linked: false, account_id: 0, name: '' }
  })
  let out = false
  function Probe(): null {
    out = useGameAccountsEnabled()
    return null
  }
  renderToStaticMarkup(<Probe />)
  return out
}

describe('useGameAccountsEnabled', () => {
  it('aparece com a Riot ou com o Dota ligados', () => {
    expect(enabled(false, false)).toBe(false)
    expect(enabled(true, false)).toBe(true)
    expect(enabled(false, true)).toBe(true)
  })
})
