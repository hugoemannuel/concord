/**
 * A página da cena (docs/adr/0083) com o pedido já escrito no começo do <head>, antes do script da cena.
 * No Android o injectedJavaScriptBeforeContentLoaded do WebView é um evaluateJavascript no onPageStarted, que
 * corre contra o script da página: quando perdia, a página não via o nível, avisava o fim e a cena não aparecia.
 */
export function sceneHtml(html: string, request: { level: number; previous: number }): string {
  const data = JSON.stringify({ level: request.level, previous: request.previous }).replace(/</g, '\u003c')
  return html.replace('<head>', `<head><script>window.__LEVEL_SCENE__=${data};</script>`)
}
