import assert from 'node:assert/strict'
import test from 'node:test'
import { headings, inline, plainText, slugify, toHtml } from './markdown.mjs'

test('na linha: negrito, link e código, com o que é de fora escapado', () => {
  assert.equal(inline('**Oi** <b> [aqui](/dev/bots/) `a < **b**`'), '<strong>Oi</strong> &lt;b&gt; <a href="/dev/bots/">aqui</a> <code>a &lt; **b**</code>')
})

test('título ganha id sem acento e âncora', () => {
  assert.equal(slugify('Botões e `listas`: já!'), 'botoes-e-listas-ja')
  assert.match(toHtml('## Botões'), /<h2 id="botoes"><a class="ancora" href="#botoes">Botões<\/a><\/h2>/)
})

test('bloco de código guarda tudo ao pé da letra e mostra o nome do arquivo', () => {
  const html = toHtml('```js bot.mjs\nconst a = `<b>`\n\n# não é título\n```\ndepois')
  assert.match(html, /<span class="arquivo">bot.mjs<\/span>/)
  assert.match(html, /const a = `&lt;b&gt;`\n\n# não é título<\/code>/)
  assert.match(html, /<p>depois<\/p>$/)
})

test('lista numerada com parágrafo, código e lista dentro', () => {
  const html = toHtml('1. Um\n2. Dois\n   ```sh\n   node x\n   ```\n3. Três\n   - a\n   - b\n\nfim')
  assert.equal((html.match(/<li>/g) ?? []).length, 5)
  assert.match(html, /<ol><li>Um<\/li><li>Dois<div class="codigo">.*node x.*<\/li><li>Três<ul><li>a/s)
  assert.match(html, /<p>fim<\/p>$/)
})

test('lista que continua depois de um bloco segue a conta', () => {
  assert.match(toHtml('1. a\n2. b\n\n```sh\nx\n```\n\n3. c'), /<ol><li>a<\/li><li>b<\/li><\/ol>[\s\S]*<ol start="3"><li>c/)
})

test('tabela, aviso e cartões', () => {
  assert.match(toHtml('| A | B |\n|---|---|\n| `x\\|y` | 2 |'), /<th>A<\/th>.*<td><code>x\|y<\/code><\/td><td>2<\/td>/)
  assert.match(toHtml('> **Atenção:** cuidado\n> aqui'), /<div class="aviso"><p><strong>Atenção:<\/strong> cuidado aqui<\/p><\/div>/)
  const cards = toHtml('::: caminhos\n### [Sem código](/dev/sem-codigo/)\nMonte regras.\n### [Com IA](/dev/com-ia/)\nCopie.\n:::')
  assert.equal((cards.match(/class="cartao"/g) ?? []).length, 2)
})

test('o índice ignora o que está dentro de código e de cartões', () => {
  assert.deepEqual(headings('## Um\n```\n## não\n```\n::: c\n### [x](/)\n:::\n### `Dois`'), [{ level: 2, text: 'Um', id: 'um' }, { level: 3, text: 'Dois', id: 'dois' }])
})

test('imagem em linha própria vira figure com figcaption e sai do plainText', () => {
  const html = toHtml('![Tela "inicial" da Salinha](/ajuda/imagens/home.webp)\n\n![](/ajuda/imagens/sem-alt.webp)')
  assert.match(html, /<figure class="print"><img src="\/ajuda\/imagens\/home\.webp" alt="Tela &quot;inicial&quot; da Salinha" loading="lazy" decoding="async"><figcaption>Tela &quot;inicial&quot; da Salinha<\/figcaption><\/figure>/)
  assert.match(html, /<figure class="print"><img src="\/ajuda\/imagens\/sem-alt\.webp" alt="" loading="lazy" decoding="async"><\/figure>/)
  assert.equal(plainText('Antes ![Tela inicial](/ajuda/imagens/home.webp) depois').trim(), 'Antes  depois')
})
