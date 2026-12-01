import type { ApexBakery } from './apexBake'
import type { ApexStage } from './apexStage'
import { OPEN_FROM, WORLD_AT } from './apexTimeline'
import { worldBox, type World, type WorldKit } from './apexWorld'
import { makeGeodeWorld, makeVolcanoWorld } from './apexWorldsDeep'
import { makeCathedralWorld, makeCosmosWorld, makeVoidWorld } from './apexWorldsLight'
import { makeGoldWorld, makeSilverWorld } from './apexWorldsMetal'
import { makeJungleWorld, makeTideWorld } from './apexWorldsWild'
import type { Tex } from './genesisNoise'

/** Os nove mundos, na ordem dos marcos (10 a 90), cada um pintado antes de o portal dele abrir. */
export function makeWorlds(
  st: ApexStage,
  bakery: ApexBakery,
  tile: Tex | null,
  r: () => number,
  coins: number
): World[] {
  const box = worldBox(st.w, st.h)
  const makers: ((k: WorldKit) => World)[] = [
    (k) => makeSilverWorld(k, coins),
    makeGoldWorld,
    makeJungleWorld,
    makeTideWorld,
    makeGeodeWorld,
    makeVolcanoWorld,
    makeCathedralWorld,
    makeVoidWorld,
    makeCosmosWorld
  ]
  return makers.map((make, i) =>
    make({
      box,
      bakery,
      by: i === 0 ? OPEN_FROM : WORLD_AT[i - 1],
      tile,
      seed: Math.floor(r() * 1e9),
      r
    })
  )
}
