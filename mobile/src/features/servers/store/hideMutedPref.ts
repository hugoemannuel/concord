import { createServerPref } from './serverPref'

/** "Ocultar canais silenciados": de cada pessoa em cada servidor. */
export const hideMutedPref = createServerPref('salinha-ocultar-silenciados-v1', false, (v): v is boolean => typeof v === 'boolean')
