# 0140. Copiar perfil: a personalização vai por referência à mesma imagem

- Status: aceito
- Data: 2026-12-27
- Relacionado: [0011](0011-perfis-salvos-midia-por-referencia.md), [0051](0051-perfil-por-servidor.md),
  [0075](0075-molduras-preset-no-backend.md)

## Contexto

Quem gosta do visual do perfil de alguém quer usar o mesmo: faixa, moldura, cor do banner, tema do cartão e estilo do nome
(fonte, cores e efeito). Nome, foto, banner, textos, links e sons continuam os de quem copiou. O cartão mostra o perfil do
servidor aberto quando a pessoa tem um (ADR 0051), então copiar tem de levar o que está na tela.

A faixa pode ser uma imagem enviada pela outra pessoa ou o banner dela.

## Opções consideradas

1. **O app monta o perfil e salva pelas rotas que já existem.** Sem rota nova, mas são até quatro chamadas (perfil, moldura,
   modo e imagem da faixa): se uma falha, o visual fica pela metade. A imagem ainda teria de ser baixada e enviada de novo.
2. **Uma rota que copia os arquivos.** Cada pessoa é dona do seu, mas cada cópia repete até 10 MB no servidor.
3. **Uma rota que aponta para a mesma imagem.** Uma transação, nenhum arquivo novo, e a pergunta "alguém ainda usa?" do
   ADR 0011 já existe.

## Decisão

Opção 3. `POST /users/me/profile/copy {user_id, server_id?}` (`internal/profilecopy`) lê o perfil pelas mesmas regras de quem
abre o cartão, junta o que a pessoa trocou no servidor, se veio um (só para membro dele), e grava com
`ProfileService.ApplyLook`, que avisa todo mundo como qualquer edição.

- A faixa copiada vira **imagem própria** de quem copiou, mesmo quando na outra pessoa ela é o banner: trocar o banner de um
  lado não muda a faixa do outro.
- Quem copia de alguém sem faixa fica sem faixa, e a imagem própria que tinha continua guardada.
- Bots e o próprio perfil não são copiados.

Para a imagem não sumir de quem copiou, "alguém ainda usa?" passa a olhar também `users.nameplate_url`, e a exclusão de conta
deixa no disco as imagens de perfil que outra pessoa ainda usa.

## Consequências

- O arquivo de uma faixa pode continuar no disco depois que a dona original trocou de faixa ou apagou a conta: sai quando a
  última pessoa parar de usar.
- Copiar troca o visual de quem copiou sem volta automática; por isso o app pede confirmação.
- A rota não abre para tokens da API pública (a lista de rotas abertas é fechada).

## Fontes

- Padrão do repo: ADR 0011 (mídia por referência) e `ProfileService.ApplySnapshot` (perfis salvos).
