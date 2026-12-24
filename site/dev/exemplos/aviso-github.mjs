// Aviso do GitHub por webhook, com a sua cara. Não é um bot: é um script que manda uma mensagem e acaba.
//
// Para os avisos prontos (push, pull request, issue, versão, falha de workflow) nem precisa disto: crie um
// webhook no canal, cole o endereço com /github no fim em Settings → Webhooks do repositório e escolha
// application/json.
//
// Use este script num GitHub Action, quando quiser escolher o que avisar (veja aviso-github.yml).
//   SALINHA_WEBHOOK: o endereço do webhook, guardado em Settings → Secrets → Actions.
const { SALINHA_WEBHOOK, GITHUB_REPOSITORY, GITHUB_REF_NAME, GITHUB_ACTOR, GITHUB_RUN_ID, GITHUB_SERVER_URL = 'https://github.com', RESULTADO = 'success' } = process.env

if (!SALINHA_WEBHOOK) throw new Error('Falta SALINHA_WEBHOOK: o endereço do webhook do canal.')

const passed = RESULTADO === 'success'
const message = {
  username: 'GitHub',
  embeds: [
    {
      title: passed ? 'Publicado!' : 'A publicação falhou',
      description: `**${GITHUB_REPOSITORY}**, por ${GITHUB_ACTOR}`,
      color: passed ? '#2da44e' : '#cf222e',
      fields: [{ name: 'Versão', value: GITHUB_REF_NAME, inline: true }],
      timestamp: new Date().toISOString()
    }
  ],
  components: [{ type: 1, components: [{ type: 2, style: 5, label: 'Ver no GitHub', url: `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}` }] }],
  // Nome de branch e de pessoa vêm de fora: não deixe que avisem ninguém.
  allowed_mentions: { parse: [] }
}

const answer = await fetch(SALINHA_WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(message) })
if (!answer.ok) throw new Error(`A Salinha recusou (${answer.status}): ${await answer.text()}`)
console.log('Aviso mandado.')
