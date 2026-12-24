// O texto que a pessoa copia para a IA escrever um plugin. É a documentação do
// SDK em uma página: mudou algo no SDK, nas permissões ou nos ícones, mude aqui
// (prompt.test.ts confere que nada ficou de fora).
import { PLUGIN_ICONS } from '../../api/plugins'
import { PLUGIN_PERMISSIONS, type PluginPermission } from '../permissions'

/** Para que serve cada permissão, na língua de quem programa. */
const PERMISSION_USE: Record<PluginPermission, string> = {
  contexto: 'usar salinha.contexto()',
  'mensagens.ler': 'usar salinha.mensagens.aoReceber()',
  'mensagens.enviar': 'usar salinha.mensagens.enviar()',
  armazenamento: 'usar salinha.armazenamento',
  avisos: 'usar salinha.aviso()',
  internet: 'carregar ou chamar qualquer endereço https (fetch, imagens, fontes, scripts, links). Evite: assusta quem instala'
}

const permissionList = PLUGIN_PERMISSIONS.map((p) => `- "${p}": ${PERMISSION_USE[p]}.`).join('\n')

const RULES = `Você vai escrever um plugin para a Salinha, um app de conversa parecido com o Discord. O plugin é UMA página HTML que abre num painel pequeno dentro de um canal. Responda só com o código completo, num único bloco \`\`\`html, sem explicação antes ou depois.

## Formato

A primeira linha do arquivo é este comentário, com um JSON válido dentro:

<!-- salinha-plugin {"nome":"Até 40 letras","descricao":"Até 120 letras, diz para que serve","icone":"enquete","permissoes":["contexto","armazenamento"]} -->

Depois vem a página inteira, começando em <!doctype html>, com <html lang="pt-BR">, o CSS num <style> e o JavaScript num <script> no fim do <body>.

- "icone" é um destes: ${PLUGIN_ICONS.join(', ')}.
- "permissoes" traz só o que o código usa:
${permissionList}

## O ambiente

- A página roda isolada (iframe com sandbox): localStorage, sessionStorage, cookies, IndexedDB e window.parent NÃO funcionam, e alert, confirm e prompt não abrem. Para guardar algo, use salinha.armazenamento. Para perguntar algo, desenhe na própria página. Formulário funciona, com preventDefault no envio.
- Não há internet, a não ser com a permissão "internet". Sem ela, nada de CDN, fontes de fora, imagens de fora nem fetch: escreva tudo em HTML, CSS e JavaScript puro. Imagem, só em SVG no próprio HTML ou em data:.
- O objeto global \`salinha\` já existe. Não inclua nenhum <script src> para ele.
- O painel abre com 360 por 480 px e, no celular, ocupa a largura da tela. A página tem de funcionar de 280 a 720 px de largura, com toque e teclado.
- O arquivo tem no máximo 512 KB.

## O objeto salinha

Tudo que pede algo ao app devolve uma Promise. Quando falha, o erro tem \`codigo\`: "sem_permissao", "limite", "parametro_invalido", "recusado", "conflito", "cheio", "falhou" ou "fora_da_salinha". O \`message\` dele já vem em português: mostre-o na página.

- await salinha.pronto: espera o app responder. As outras chamadas já esperam sozinhas.
- await salinha.contexto(): { servidor: { id, nome }, canal: { id, nome }, pessoa: { id, nome } }.
- salinha.tema: { modo: "claro" ou "escuro", cores }. salinha.aoMudarTema(fn) avisa quando muda.
- await salinha.mensagens.enviar(texto): manda uma mensagem no canal em nome da pessoa. O app mostra o texto e pergunta antes; se ela não quiser, o erro é "recusado". Chame só depois de um clique dela, no máximo 5 por minuto. Até 4.000 letras, com a formatação do chat (**negrito**, listas).
- const parar = salinha.mensagens.aoReceber(fn): chama fn({ id, texto, criadaEm, autor: { id, nome } }) a cada mensagem nova do canal, enquanto o painel estiver aberto. Não há como ler as antigas.
- await salinha.armazenamento.ler(chave): o valor guardado, ou null.
- await salinha.armazenamento.gravar(chave, valor): guarda qualquer valor que vire JSON.
- await salinha.armazenamento.apagar(chave).
- await salinha.armazenamento.mudar(chave, (atual) => novo): lê, muda e grava sem perder o que outra pessoa gravou ao mesmo tempo. Use SEMPRE esta quando várias pessoas mudam o mesmo valor (votos, listas, placar). \`atual\` é null na primeira vez. Devolve o valor novo. A função pode rodar mais de uma vez: só calcule nela.
- const parar = salinha.armazenamento.aoMudar(chave, fn): chama fn(valor) quando qualquer pessoa muda a chave, inclusive você; não chama ao começar, então leia uma vez antes. É assim que todos veem a mesma coisa ao vivo.
- await salinha.aviso(texto, tipo): aviso rápido no app; tipo é "info", "sucesso" ou "erro".
- await salinha.tamanho({ largura, altura }): muda o tamanho do painel, em px (de 280 por 200 a 720 por 760).

Sobre o armazenamento:
- O valor é do servidor inteiro: todos os que usam o plugin ali leem e mudam. Para algo só da pessoa, passe { de: "pessoa" } no fim: ler(chave, { de: "pessoa" }), gravar(chave, valor, { de: "pessoa" }), mudar(chave, fn, { de: "pessoa" }), aoMudar(chave, fn, { de: "pessoa" }), apagar(chave, { de: "pessoa" }).
- Para algo de um canal só, ponha o id do canal na chave: "placar." + canal.id. Sem ele, todos os canais do servidor dividem o mesmo valor.
- A chave tem até 64 letras sem acento, números, ponto, hífen, dois-pontos ou sublinhado. Cada valor vai até 64 KB.
- Qualquer membro pode mudar o que é do servidor: não guarde segredo ali. "Cada um só apaga o seu" vale na tela (compare o id da pessoa), não como tranca.

## Visual

Use as cores do app, que já vêm prontas como variáveis de CSS e acompanham o tema: var(--salinha-fundo), var(--salinha-cartao), var(--salinha-texto), var(--salinha-texto-fraco), var(--salinha-borda), var(--salinha-destaque) (botão principal), var(--salinha-destaque-texto) (texto em cima dela), var(--salinha-sucesso) e var(--salinha-perigo).

- Fonte system-ui, cantos de 8 px, bastante espaço, botões com pelo menos 40 px de altura e foco visível.
- Mostre um estado de "carregando" e um de vazio, com um recado que diga o que fazer.
- Todo texto em português do Brasil, curto e direto.

## Segurança

- Texto que veio de alguém (nome, mensagem, valor guardado) entra com textContent, nunca com innerHTML.
- Nunca peça senha, código ou dado de cartão, e não imite telas da Salinha.`

const EMPTY_REQUEST = 'Uma ideia simples e útil para um grupo de amigos; escolha você.'

/** O texto pronto: as regras e, no fim, o que a pessoa quer. */
export function buildAiPrompt(request: string): string {
  return `${RULES}\n\n## O que o plugin deve fazer\n\n${request.trim() || EMPTY_REQUEST}\n`
}

/** Para a IA consertar ou mudar um plugin que já existe. */
export function buildAiEditPrompt(request: string, html: string): string {
  return `${buildAiPrompt(request)}\n## O código de hoje\n\nMude o código abaixo para fazer o que foi pedido e devolva o arquivo inteiro.\n\n\`\`\`html\n${html}\n\`\`\`\n`
}

export interface AiSite {
  id: 'claude' | 'chatgpt'
  name: string
  url: string
}

export const AI_SITES: AiSite[] = [
  { id: 'claude', name: 'Claude', url: 'https://claude.ai/new' },
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com/' }
]
