# Bots no app Android (tarefa android)

Contrato: Mensagens ricas, Comandos e interações, Bots e Webhooks (sessão 28). O comportamento é o do
desktop (`features/botMessages`, `features/bots`, `features/webhooks`); a tela é a do celular. Segue os
padrões do `mobile/` (ADR 0021: lógica pura por cópia adaptada, um store por responsabilidade): sem ADR.

## Decisões

- **Mesmas pastas do desktop** em `mobile/src/features`: `botMessages`, `bots`, `webhooks`. O arquivo de
  `lib/` copiado leva o aviso "Cópia do desktop: mantenha os dois iguais".
- **Preencher um comando**: três jeitos pesquisados. (1) folha por cima da tela, com um campo por vez;
  (2) tudo numa linha de texto, como o Discord antigo; (3) formulário no lugar do campo de mensagem, com a
  lista de pessoas, canais e cargos logo acima. Ficou o (3): é o do desktop, o teclado não fecha entre um
  campo e outro e a conversa continua à vista. "Próximo" no teclado anda pelos campos; o voltar do Android
  fecha o formulário.
- **Lista de um bot** (`select`) abre uma folha de baixo, como as outras escolhas do app.
- **Adicionar bot** é uma rota (`/bots/<id>/adicionar`), como o convite: `salinha://bots/<id>/adicionar`,
  o link tocado no chat e o link colado caem nela.
- **Fica no computador e na web**, com uma linha e o link onde a pessoa procuraria: editor de regras,
  código e IA, criação de plugin, MCP, banner, vitrine e endereço HTTP do bot.

## Passos (cada um com teste primeiro)

1. Estrutural: corpo da mensagem num arquivo próprio.
2. Texto: `[rótulo](link)` só em bot e webhook, com o rótulo honesto.
3. `botMessages/lib`: embeds, componentes, comandos, formulário, eventos.
4. Stores: comandos da sala, formulário, interações.
5. Conversa: selo, "usou /comando", agrupamento, embeds, botões, lista, efêmeras, modal.
6. "/" com os comandos de todos os bots e o formulário.
7. `bots`: API, adicionar pelo link, cartão do bot, bots do servidor, meus bots.
8. `webhooks`: ver, criar, copiar, testar, trocar endereço, apagar.
9. Cargo próprio do bot não se dá, não se tira e não se apaga.
10. Conferir contra o backend de verdade, `expo export`, revisão por subagente, `affected-tests pr`.
