interface RouteLike {
  params?: object
  state?: StateLike
}

interface StateLike {
  routes: RouteLike[]
}

/** Alguma tela aberta (a da frente ou uma por baixo dela) é deste servidor? */
export function hasServerRoute(state: StateLike | undefined, serverId: string): boolean {
  return Boolean(
    state?.routes.some((route) => (route.params as { serverId?: string } | undefined)?.serverId === serverId || hasServerRoute(route.state, serverId))
  )
}
