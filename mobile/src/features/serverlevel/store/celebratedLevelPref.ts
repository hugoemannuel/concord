import { createServerPref } from '../../servers/store/serverPref'

/** O último nível de cada servidor já festejado neste aparelho (0 = nunca guardado). É só conveniência de cada pessoa. */
export const celebratedLevelPref = createServerPref('salinha-nivel-servidor-visto-v1', 0, (v): v is number => typeof v === 'number' && Number.isFinite(v))
