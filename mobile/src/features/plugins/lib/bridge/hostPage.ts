import type { PluginFrameSpec } from '../pluginFrame'
import type { StartMessage } from './protocol'

// A página nossa que fica na WebView e guarda o iframe do plugin (docs/adr/0156). Ela faz o papel da janela
// do app no desktop: confere quem falou, entrega a porta e repassa os pedidos. Quem decide é o app (bridge.ts).

/** Origem da página hospedeira: outra que não a do servidor, e uma das que ele aceita em volta (backend/internal/plugin/page.go). */
export const HOST_ORIGIN = 'http://localhost'

/** Pedido maior que isso nem sai da página: o maior valor aceito é de 64 KB, e o JSON pode crescer 6 vezes. */
const MAX_CALL_CHARS = 512 * 1024

/**
 * No Android o iframe também enxerga window.ReactNativeWebView. Por isso o app só ouve o que vem com a chave, que
 * nasce aqui, sai antes de o iframe existir e o plugin não tem como ler (outra origem).
 */
export const HOST_SCRIPT = `(function () {
  'use strict'
  var dados = JSON.parse(document.getElementById('dados').textContent)
  var app = window.ReactNativeWebView
  var bytes = crypto.getRandomValues(new Uint8Array(24))
  var chave = ''
  for (var i = 0; i < bytes.length; i++) chave += ('0' + bytes[i].toString(16)).slice(-2)
  app.postMessage('chave:' + chave)

  var quadro = document.createElement('iframe')
  var porta = null

  function contar(tipo, pedido) {
    app.postMessage(chave + '{"tipo":"' + tipo + '","pedido":' + (pedido || 'null') + '}')
  }
  function escrever(m, params) {
    try {
      var texto = JSON.stringify({ instancia: m.instancia, id: m.id, metodo: m.metodo, params: params })
      return texto.length > ${MAX_CALL_CHARS} ? null : texto
    } catch (e) {
      return null
    }
  }
  function repassar(e) {
    var m = e.data
    if (!m || typeof m !== 'object') return
    // Valor que não vira JSON ou passa do tamanho: vai sem ele, e o app responde que é inválido.
    var texto = escrever(m, m.params) || escrever(m, {})
    if (texto) contar('pedido', texto)
  }

  window.addEventListener('message', function (e) {
    var m = e.data
    if (!e.source || e.source !== quadro.contentWindow || e.origin !== dados.origem) return
    if (!m || m.salinha !== dados.inicio.salinha) return
    if (m.tipo === 'saiu') contar('saiu')
    if (m.tipo !== 'pronto' || porta) return
    var canal = new MessageChannel()
    porta = canal.port1
    porta.onmessage = repassar
    quadro.contentWindow.postMessage(dados.inicio, '*', [canal.port2])
  })
  window.salinhaResponder = function (m) {
    if (porta) porta.postMessage(m)
  }

  quadro.setAttribute('sandbox', dados.sandbox)
  quadro.setAttribute('referrerpolicy', 'no-referrer')
  quadro.title = dados.titulo
  quadro.addEventListener('load', function () {
    contar('carregou')
  })
  quadro.src = dados.endereco
  document.body.appendChild(quadro)
})()`

/** JSON seguro dentro de um <script>: sem "<" não dá para fechar a tag. */
const embed = (value: unknown): string =>
  JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')

export interface HostPageInput {
  title: string
  spec: PluginFrameSpec
  start: StartMessage
}

/** O HTML da página hospedeira; tudo que não é nosso entra como dado, nunca como código. */
export function hostPageHtml({ title, spec, start }: HostPageInput): string {
  const data = { titulo: title, endereco: spec.src, sandbox: spec.sandbox, origem: spec.origin, inicio: start }
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-src ${spec.frameSrc}; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>html, body { margin: 0; height: 100%; overflow: hidden } iframe { display: block; width: 100%; height: 100%; border: 0; background: #fff }</style>
</head>
<body>
<script id="dados" type="application/json">${embed(data)}</script>
<script>${HOST_SCRIPT}</script>
</body>
</html>`
}

/** O código que entrega uma resposta ou um evento ao plugin, pela porta dele. */
export const replyScript = (body: Record<string, unknown>): string => `window.salinhaResponder && window.salinhaResponder(${embed(body)});true`
