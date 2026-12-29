// Cópia do desktop (frontend/src/renderer/src/features/mcp/lib/askPhrase.ts): mantenha os dois iguais.
/**
 * A frase que a pessoa manda para a IA. As que mexem no computador se ligam
 * sozinhas; as outras (Claude e ChatGPT no site) explicam o caminho.
 */
export const askPhrase = (mcpUrl: string): string =>
  `Se conecta no MCP da Salinha para mim: ${mcpUrl}\nSe não conseguir, me explica o passo a passo.`
