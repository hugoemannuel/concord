/** O que se lê do estado da navegação: as telas empilhadas, cada uma com as de dentro. */
export interface RouteStack {
  routes?: { name?: string; state?: RouteStack }[]
}

/** A tela da chamada já está aberta, com outra por cima? */
export const hasCallRoute = (stack: RouteStack | undefined): boolean => (stack?.routes ?? []).some((route) => route.name === 'chamada' || hasCallRoute(route.state))

/** Telas em que a barrinha da chamada não aparece: o início (tem a dele), a própria chamada, atender e autorizar um programa. */
const WITHOUT_DOCK = ['/', '/chamada', '/tela-cheia', '/chamada-recebida', '/autorizar']

/** A visita de quem veio por um link de visitante também é a tela da chamada. */
export const showsCallDock = (path: string): boolean => !WITHOUT_DOCK.includes(path) && !path.startsWith('/visitas/')
