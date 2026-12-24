// As páginas de /dev, na ordem do menu. Página nova: um arquivo em docs/dev e uma linha aqui.
export const SITE = 'https://salinha.bhrx.com.br'

export const PAGES = [
  { slug: '', source: 'inicio.md', menu: 'Começo rápido', about: 'Os três jeitos de criar, qual ferramenta usar e os limites.' },
  { slug: 'sem-codigo', source: 'sem-codigo.md', menu: 'Bot sem código', about: 'Regras em JSON: gatilhos, ações, condições e variáveis.' },
  { slug: 'bots', source: 'bots.md', menu: 'Bots com código', about: 'Criar, eventos, mensagens, cartões, permissões, o SDK e o protocolo sem ele.' },
  { slug: 'comandos', source: 'comandos.md', menu: 'Comandos e botões', about: 'Comandos com barra, botões, listas, modais e respostas por HTTP.' },
  { slug: 'exemplos', source: 'exemplos.md', menu: 'Exemplos', about: 'Boas-vindas, enquete, moderação, lembrete, aviso do GitHub e um bot em Python.' },
  { slug: 'webhooks', source: 'webhooks.md', menu: 'Webhooks', about: 'Um endereço que escreve num canal: GitHub, Grafana, scripts.' },
  { slug: 'plugins', source: 'plugins.md', menu: 'Plugins', about: 'Uma página HTML dentro do canal, com o objeto salinha.' },
  { slug: 'mcp', source: 'mcp.md', menu: 'MCP', about: 'Ligar a conta ao Claude, ao ChatGPT, ao Cursor e a outros.' },
  { slug: 'api', source: 'api.md', menu: 'Referência da API', about: 'Tokens, erros, limites e todas as rotas, com os campos.' }
]

export const pageUrl = (slug) => (slug ? `/dev/${slug}/` : '/dev/')
export const markdownUrl = (slug) => `/dev/${slug || 'inicio'}.md`
