import { SERVER_SCENE_HTML } from './serverSceneHtml.generated'

export interface ServerSceneRequest {
  level: number
  previous: number
  name: string
  iconUrl?: string | null
  inCall: boolean
}

/**
 * A página da animação (docs/adr/0083) com o pedido escrito no começo do <head>, antes do script da cena (o porquê
 * está em levels/lib/sceneHtml.ts). O nome vem do servidor: `<` vai escapado para não fechar o script.
 */
export function serverScenePage(request: ServerSceneRequest): string {
  const data = JSON.stringify(request).replace(/</g, '\\u003c')
  return SERVER_SCENE_HTML.replace('<head>', () => `<head><script>window.__SERVER_SCENE__=${data};</script>`)
}
