// Cópia do desktop (frontend/src/renderer/src/features/mcp/lib/setupGuides.ts): mantenha os dois iguais.
// Como ligar a Salinha em cada programa. Os nomes entre aspas são os do próprio
// programa e mudam com o tempo; conferidos em 24/12/2026 em:
//   Claude       https://support.claude.com/en/articles/11175166
//   Claude Code  https://code.claude.com/docs/en/mcp
//   ChatGPT      https://developers.openai.com/api/docs/guides/developer-mode
//   Cursor       https://cursor.com/docs/context/mcp
//   VS Code      https://code.visualstudio.com/docs/agents/reference/mcp-configuration

export interface GuideStep {
  text: string
  /** Página do programa para abrir. */
  link?: string
  /** Comando ou arquivo pronto para copiar. */
  code?: string
}

export interface SetupGuide {
  id: string
  label: string
  steps: GuideStep[]
}

const SIGN_IN = 'Quando a Salinha abrir, entre na sua conta, escolha as permissões e autorize.'
const json = (value: unknown): string => JSON.stringify(value, null, 2)

export function setupGuides(mcpUrl: string): SetupGuide[] {
  return [
    {
      id: 'claude',
      label: 'Claude',
      steps: [
        { text: 'Abra os conectores do Claude:', link: 'https://claude.ai/customize/connectors' },
        { text: 'Clique em "Add" e depois em "Add custom connector".' },
        { text: 'Cole o endereço da Salinha e siga até o fim.' },
        { text: SIGN_IN },
        { text: 'Na conversa, ligue a Salinha no botão +, em "Connectors".' }
      ]
    },
    {
      id: 'claude-code',
      label: 'Claude Code',
      steps: [
        {
          text: 'Rode no terminal:',
          code: `claude mcp add --transport http --scope user salinha ${mcpUrl}`
        },
        { text: 'Abra o Claude Code, digite /mcp, escolha salinha e entre.' },
        { text: SIGN_IN }
      ]
    },
    {
      id: 'chatgpt',
      label: 'ChatGPT',
      steps: [
        { text: 'No navegador, abra os plugins do ChatGPT:', link: 'https://chatgpt.com/plugins' },
        {
          text: 'Clique no + e em "Add custom MCP server". Se a opção não aparecer, a sua conta do ChatGPT não tem esse recurso liberado.'
        },
        { text: 'Dê o nome Salinha, cole o endereço e, na autenticação, escolha "OAuth".' },
        { text: 'Aceite o aviso, clique em "Create as a plugin" e instale o plugin.' },
        { text: SIGN_IN },
        { text: 'Na conversa, digite @ e escolha a Salinha.' }
      ]
    },
    {
      id: 'cursor',
      label: 'Cursor',
      steps: [
        {
          text: 'Coloque isto no arquivo ~/.cursor/mcp.json (vale para todos os projetos) ou em .cursor/mcp.json, dentro de um projeto:',
          code: json({ mcpServers: { salinha: { url: mcpUrl } } })
        },
        { text: 'Se o arquivo já existir, junte só a parte "salinha" à lista que está lá.' },
        { text: 'Abra o Cursor de novo e entre na Salinha quando ele pedir.' },
        { text: SIGN_IN }
      ]
    },
    {
      id: 'vscode',
      label: 'VS Code',
      steps: [
        {
          text: 'Aperte Ctrl+Shift+P (no Mac, Cmd+Shift+P), escolha "MCP: Add Server", depois HTTP, e cole o endereço.'
        },
        {
          text: 'Se preferir um arquivo, salve isto em .vscode/mcp.json, dentro do projeto:',
          code: json({ servers: { salinha: { type: 'http', url: mcpUrl } } })
        },
        { text: 'Inicie o servidor salinha e aceite entrar quando o VS Code perguntar.' },
        { text: SIGN_IN }
      ]
    }
  ]
}
