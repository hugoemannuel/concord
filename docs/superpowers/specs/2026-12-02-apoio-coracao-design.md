# Campanha de apoio por Pix + badge "Coração da Salinha"

> **Atualização (2026-12-02, decisão do dono):** o provedor passou a ser a
> **AbacatePay** (API v2, checkout transparente) no lugar do Mercado Pago. O
> que esta spec diz sobre o Mercado Pago (API de Orders, `MP_*`, assinatura
> `x-signature`, e-mail do pagador) foi substituído: chave e webhook da
> AbacatePay (`ABACATEPAY_API_KEY`, `ABACATEPAY_WEBHOOK_SECRET`, segredo no
> `X-Webhook-Secret`), nenhum dado de quem doa vai ao provedor, e Pix em
> disputa (MED, `UNDER_DISPUTE`) sai do ranking e volta se a disputa for
> derrubada (depois do fechamento, recalcula o top 10 como no estorno). Ver o
> [ADR 0078](../../adr/0078-pagamento-pix-abacatepay.md).

Data: 2026-12-02 · Status: aprovada (2026-12-02) · ADR: [0078](../../adr/0078-pagamento-pix-abacatepay.md)

## Objetivo

Receber apoio financeiro para a Salinha por Pix, **sem nenhum trabalho manual**
do time, e premiar os 10 maiores apoiadores da campanha com uma badge mítica
exclusiva, a **"Coração da Salinha"**. O dinheiro mantém a Salinha no ar e
remunera quem a faz; os textos dizem isso sem prometer destino específico
("apoiar a Salinha", nunca "pagar o servidor"), para ninguém doar enganado.

O que dá vontade de doar é a **disputa pelas 10 vagas**: o ranking aparece
durante e depois da campanha, só com nomes e posições.

## Decisões (com o porquê)

| Decisão | Porquê |
|---|---|
| Pix por **Mercado Pago**, conta no **CPF** do dono do projeto, já existente | Aceita CPF, Pix por API com webhook, taxa ~0,99% (barato em doação pequena). Asaas cobra R$ 1,08–2,15 fixo por Pix; AbacatePay exige CNPJ; link externo (apoia.se/Livepix) não sabe quem é quem e exigiria conferência manual. |
| Confirmação **automática** (webhook + conferência na API do MP) | Requisito: zero trabalho manual. |
| **Sem números públicos**: nem custo, nem meta, nem valor por pessoa | Pedido do usuário (acha invasivo). Cada pessoa vê só o próprio total. |
| Ranking **visível durante e depois**, só nome, avatar e posição | É o motor da campanha (corrida pelas vagas). |
| Entrada pela **barra lateral**: ícone dourado enquanto a campanha estiver aberta | Escolha do usuário no mockup (opção C). Some quando fecha. |
| Campanha liga/fecha por **variável de ambiente** (`APOIO_ATE`), como `VOTACAO_NOME_ATE` | Ligar sem deploy de código; mesmo padrão já usado. A data será definida pelo usuário na hora de ligar. |
| Badge **mítica, exclusiva, numerada de 1 a 10**, dada sozinha no fechamento | Mesmo formato do "Top 10 do Nível 100" e do "Padrinho do Nome". |
| **Só esta campanha** | Futuras campanhas serão de outros tipos, talvez sem badge. O banco guarda um identificador de campanha para não travar o futuro (escolha de construção, invisível). |
| App Android **fora** | Decisão do dono: o mobile fica fora das features novas por ora. |

## Regras de funcionamento

- **Valores**: botões R$ 5, 10, 25, 50 e "Outro". Mínimo R$ 2, máximo R$ 1.000
  por Pix, em reais inteiros ou com centavos.
- **Pix**: cobrança dinâmica criada na hora, **válida por 30 minutos**. Não paga
  expira e não conta.
- **Soma**: o ranking é a soma dos Pix **aprovados** de cada pessoa durante a
  campanha. **Empate**: fica na frente quem chegou ao total primeiro (o
  `pago_em` mais antigo da última doação que formou a soma).
- **Estorno/devolução** (MED, chargeback do Pix): o valor sai da soma da
  pessoa (status `refunded`).
- **Fechamento** (`APOIO_ATE`): antes de calcular, o serviço reconfere no MP as
  doações ainda pendentes criadas nos últimos 30 minutos; aí grava o top 10
  daquele momento e concede a badge. Pix pago depois do fechamento é registrado
  e agradecido, mas **não muda o ranking**. O ícone some da barra.
- **Estorno depois do fechamento** (decisão do usuário, opção B): a badge
  acompanha o dinheiro. O webhook de estorno recalcula a soma da campanha
  fechada (só doações aprovadas até `APOIO_ATE`); se a pessoa sair do top 10,
  perde a badge e quem passou a estar nele ganha; as posições são regravadas
  em `badge_coracao` na ordem nova. Quem perdeu e quem ganhou recebem DM do
  Salinha Bot; quem só mudou de posição não é avisado. Só estorno dispara isso.
- **Ninguém doou**: fecha sem badge, sem erro.
- **Conta excluída**: as doações dela saem do ranking (a doação fica com
  `user_id` nulo para a contabilidade). Depois do fechamento, a vaga dela fica
  vazia (ON DELETE CASCADE em `badge_coracao`) e **ninguém é renumerado**.
- **Quem pode doar** (decisão de construção): só conta real, ou seja, não convidado
  (`internal/guest`), não bot e com e-mail confirmado (o filtro `contaRealSQL`
  dos badges sociais; o MP exige e-mail). Quem não pode vê o ranking com o
  botão desativado e o motivo.
- **Identidade da campanha** (decisão de construção): chave fixa no código,
  `coracao-2026`. Adiar `APOIO_ATE` não zera somas. O fechamento é gravado em
  `apoio_campanhas (campanha PK, fechada_em)` e nunca roda duas vezes. A
  campanha começa quando é ligada: só se doa com ela aberta.
- **Visibilidade**: ranking com nome e avatar da Salinha de quem doou; valores
  nunca aparecem para outras pessoas, nem na API.

## Arquitetura

Monólito modular, igual ao `internal/namevote` (molde principal). Primeira
integração de pagamento do repo → [ADR 0078](../../adr/0078-pagamento-pix-abacatepay.md)
(proposto). **Sem dependência nova**: cliente HTTP com `net/http` e HMAC da
biblioteca padrão.

### Backend

```
backend/internal/apoio/                módulo da campanha
  model.go          Doacao, status, View (o que GET /apoio devolve), erros
  repository.go     apoio_doacoes + badge_coracao (SQL)
  service.go        criar doação, confirmar, ranking, ver a própria soma
  close.go          Run/tick: fecha na data, reconfere pendentes, concede badge, avisa
  webhook.go        valida assinatura e confirma pela API (nunca confia no corpo)
  handler.go        HTTP
  routes.go         /apoio (com login) e /apoio/webhook/mercadopago (sem login, assinado)
  provider.go       interface PixProvider { CreateCharge, GetPayment }
backend/internal/platform/mercadopago/  cliente HTTP do MP (implementa PixProvider)
backend/internal/badge/
  catalog_base.go   categoria "coracao" (logo depois de "batismo")
  coracao.go        GrantCoracao(ctx, campanha, ranking) + Refresh de cada um
backend/cmd/wire_apoio.go               liga tudo (lê APOIO_ATE, MP_ACCESS_TOKEN, MP_WEBHOOK_SECRET)
backend/migrations/0002xx_apoio.{up,down}.sql   (número no momento do PR)
```

**Tabelas**

- `apoio_doacoes`: `id UUID PK` (vai como `external_reference` no MP),
  `campanha TEXT`, `user_id UUID NULL REFERENCES users ON DELETE SET NULL`,
  `valor_centavos INT CHECK (>= 200 AND <= 100000)`, `status TEXT
  (pending|approved|refunded|expired)`, `mp_payment_id TEXT UNIQUE`,
  `qr_code TEXT`, `qr_base64 TEXT`, `expira_em`, `criado_em`, `pago_em NULL`.
- `badge_coracao`: `campanha TEXT`, `posicao INT CHECK 1..10`, `user_id UUID
  REFERENCES users ON DELETE CASCADE`, `PK (campanha, posicao)`,
  `UNIQUE (campanha, user_id)`. Tirar a linha tira a badge (como `badge_top10`).

**Rotas**

| Método | Rota | Quem | O quê |
|---|---|---|---|
| GET | `/api/apoio` | logado | campanha (aberta? fecha quando), top 10 (nome, avatar, posição), minha posição e **minha** soma |
| POST | `/api/apoio/doacoes` | logado | `{valor_centavos}` → cria a cobrança no MP, devolve QR, copia-e-cola e expiração |
| GET | `/api/apoio/doacoes/:id` | dono da doação | status; se pendente, reconfere no MP (rede de segurança caso o webhook se perca) |
| POST | `/api/apoio/webhook/mercadopago` | MP | valida `x-signature` (HMAC-SHA256 com `MP_WEBHOOK_SECRET`), busca o pagamento por id na API e só então confirma; idempotente; responde 200 rápido |

**Confirmação**: o status vale só se veio de `GET /v1/orders/{id}` (API de Orders do Checkout Transparente) com o
`MP_ACCESS_TOKEN`, com `external_reference` e valor iguais aos gravados.
Confirmar duas vezes não duplica. Ao aprovar: evento WebSocket `apoio:update`
(broadcast, ranking sem valores) e `apoio:paid` na sala `user:` de quem doou;
Salinha Bot agradece na DM.

**Limites**: no máximo 3 cobranças pendentes por pessoa ao mesmo tempo e
limite de taxa no POST (evita gerar QR em massa). Dados mandados ao MP: valor,
descrição fixa ("Apoio à Salinha"), `external_reference` e o **e-mail da
conta** (o MP exige `payer.email` no Pix).

**Badge "coracao"**: `Exclusive: true`, raridade mítica, um tier, valor =
posição (público, como o Top 10: a posição aparece no perfil para todos).

### Frontend (desktop/web)

```
frontend/src/renderer/src/features/apoio/
  api/apoio.ts              chamadas REST
  store/apoioStore.ts       view, doação aberta, eventos WS
  hooks/useApoioEvents.ts   apoio:update / apoio:paid
  lib/apoio.ts              valores, validação do "Outro", formatação BRL, prazo
  components/
    ApoioGate.tsx           carrega depois do login (some sem campanha)
    ApoioRailButton.tsx     ícone dourado na barra lateral (ServerRail), tooltip com prazo
    ApoioModal.tsx          casca do modal (passos)
    ApoioAmountStep.tsx     título, texto, valores, botão
    ApoioPixStep.tsx        QR, copiar, "aguardando…", vira "Recebido" sozinho
    ApoioRanking.tsx        top 10 + minha posição
frontend/src/renderer/src/assets/badges/coracao-1.webp e coracao-1-64.webp
```

- A arte da badge: **blocos de ouro empilhados com o número da posição**
  (desenho "pedra fundamental" do mockup), 256 px e 64 px, sob a moldura
  mítica já existente (`MythicIcon`).
- O ícone da barra usa SVG novo em `shared/ui/icons` (coração), tokens de cor
  (dourado como token novo em `main.css`, se não houver), `focus-ring`,
  `IconButton`/`Button` de `shared/ui`.
- Sem campanha aberta (`APOIO_ATE` vazia ou passada): ícone não aparece. O
  ranking final (decisão de construção) sai de `badge_coracao` por uma rota
  que funciona mesmo com a campanha desligada (`GET /api/apoio` responde
  `closed` com o top 10 final, sem precisar do token do MP), e o modal de
  badges da "Coração da Salinha" ganha um "Ver os 10" que abre essa lista.

### Configuração e deploy

- `APOIO_ATE` em **Variables** (data RFC 3339 com fuso), como `VOTACAO_NOME_ATE`.
- `MP_ACCESS_TOKEN` e `MP_WEBHOOK_SECRET` em **Secrets**; o `deploy.yml` grava
  no `.env` da VPS. Sem token, a campanha fica desligada mesmo com data.
- Documentar em `docs/HOSPEDAGEM.md`: criar a aplicação no painel do MP,
  configurar a URL do webhook (`https://<servidor>/api/apoio/webhook/mercadopago`,
  evento "Order (Mercado Pago)"; aplicação do tipo Checkout Transparente com API de Orders), copiar token e segredo, SQL para conferir o ranking.

## Comportamento responsivo

- **360 px**: modal em tela cheia; valores em grade de 3 colunas (5/10/25 e
  50/Outro); QR com 200 px centralizado; botão "Copiar código" largo (o
  celular paga copiando, não escaneando); ranking rola dentro do modal.
- **768 px**: modal centralizado (largura máx. ~520 px), valores em 5 colunas.
- **1280 px+**: igual ao 768, com o ranking ao lado do passo de valor se couber.
- Toque e teclado: todos os valores são botões focáveis; Enter gera o Pix;
  Esc fecha; foco volta ao ícone da barra; anúncio `aria-live` quando o
  pagamento é recebido.

## Textos (aprovados pelo usuário em 2026-12-02)

Aprovados na conversa:
- Badge: nome **"Coração da Salinha"**; descrição **"Esteve entre os 10 que
  mais apoiaram a Salinha. Sem gente assim, ela não existiria."**; faixa
  "Mítico · N de 10".
- Título da campanha: **"Ajude a Salinha a se tornar real"**.

Aprovados com a spec:
- Texto da janela: "A Salinha é feita por pouca gente, no tempo livre. Seu
  apoio vai para quem faz a Salinha: manter tudo no ar e ter tempo para criar
  o que vem por aí."
- Botão: "Apoiar com Pix". Nota: "Valores nunca aparecem para ninguém. Só você
  vê quanto já apoiou."
- Ranking: "Top 10 · ganham a badge Coração da Salinha"; "Fecha em {data} às
  {hora}. Quem estiver no top 10 nessa hora ganha a badge para sempre."
- Minha posição: "Você está em {N}º" / "Você ainda não apoiou nesta campanha".
- Pix: "R$ {valor} via Pix" / "Escaneie no app do banco ou copie o código.
  Vale por 30 minutos." / "aguardando pagamento…" / "Pode fechar esta janela:
  quando cair, o Salinha Bot avisa você na DM." / Recebido: "Recebido,
  obrigado! Você está em {N}º."
- Tooltip do ícone: "Apoie a Salinha · fecha em {N} dias".
- DM ao pagar: "Recebemos seu apoio de R$ {valor}. Obrigado por ajudar a
  Salinha a se tornar real! Você está em {N}º na campanha."
- DM no fechamento (top 10): "A campanha fechou e você terminou em {N}º. A
  badge Coração da Salinha é sua para sempre. Obrigado por ajudar a Salinha a
  se tornar real."
- DM no fechamento (fora do top 10): "A campanha fechou. Obrigado por ter
  apoiado a Salinha: sem gente assim, ela não existiria."
- DM a quem perdeu a vaga por estorno: "Um Pix seu foi devolvido e você saiu do
  top 10 da campanha, então a badge Coração da Salinha saiu do seu perfil."
- DM a quem ganhou a vaga: "Uma vaga abriu no top 10 da campanha e agora ela é
  sua: você terminou em {N}º e ganhou a badge Coração da Salinha."
- Botão desativado para quem não pode doar: "Confirme seu e-mail para apoiar"
  (convidado: "Crie sua conta para apoiar").
- Aprovados depois da implementação (2026-12-02): "Apoie a Salinha · fecha hoje";
  "Código copiado"; "Seu apoio até agora: R$ X"; "A campanha fechou. Estes são
  os 10 que ganharam a badge Coração da Salinha."; "Valor (de R$ 2 a R$ 1.000)";
  "Recebido, obrigado!" (sem posição); "3º de 10 que mais apoiaram a Salinha" /
  "Um dos 10 que mais apoiaram a Salinha"; "Top 10 do apoio"; "Bots não apoiam";
  erros "Você já tem 3 Pix esperando pagamento. Pague um ou espere eles
  vencerem.", "Escolha um valor entre R$ 2 e R$ 1.000.", "Sua conta ainda não
  pode apoiar.", "A campanha já fechou.", "A campanha não está aberta.", "Não
  deu para gerar o Pix agora. Tente de novo em instantes.", "O Pix venceu. Gere
  outro para apoiar."
- DM ao time tech no fechamento: total arrecadado, número de doações e o top 10
  com valores (só para o time).

## Fora de escopo

- App Android (`mobile/`): a badge cai no ícone genérico até ter arte lá.
- Mover o dinheiro para um Cofrinho do Mercado Pago (verificar depois se a API
  permite; hoje parece só pelo app).
- Outras campanhas, recorrência mensal, metas, apoio anônimo fora do ranking.
- Nota fiscal/recibo; questões tributárias (ver com contador).

## Verificação de ponta a ponta

1. **Testes (TDD)**: serviço (criar, limites, confirmar idempotente, estorno,
   ranking e desempate, fechamento com e sem doações, pagamento após fechar,
   estorno após fechar tirando a badge e subindo o 11º, conta excluída após
   fechar sem renumerar, convidado/bot/sem e-mail recusados, adiar a data sem
   zerar e fechamento que não roda duas vezes);
   webhook (assinatura inválida → 401, payload forjado sem pagamento real no MP
   não confirma, valor diferente não confirma); repository com Postgres de
   teste; badge "coracao" no catálogo e concessão; frontend (lib de valores,
   store com eventos WS, modal passo a passo, ranking sem valores de outros).
2. **Sandbox do MP**: com credenciais de teste, gerar Pix pela UI local, pagar
   com o usuário de teste, ver o webhook chegar (túnel tipo `cloudflared`),
   o modal virar "Recebido", o ranking atualizar em outra janela e a DM do bot.
3. **Fechamento**: `APOIO_ATE` para daqui a 2 minutos; conferir badge
   concedida ao top 10 com aviso, DMs, ícone sumindo e ranking final no modal
   de badges.
4. **Responsivo**: 360/768/1280 px no `yarn dev:web`.
5. `node scripts/affected-tests.mjs pr` verde.
