# 0092. Anúncios de novidade que abrem uma vez por aparelho, na vaga das Novidades

- Status: aceito; para conta nova, emendado em 2026-12-27 (ver "Emenda: conta nova só vê o que vale para ela")
- Data: 2026-12-10

## Contexto

O rank global de servidores (#756) liga por padrão o nome e o ícone de todo
servidor no rank. Como é algo novo que todos precisam saber, todo mundo deve
ver um aviso em destaque, uma vez, depois de atualizar. O usuário pediu que a
lógica sirva para os próximos avisos do mesmo tipo.

Já existem dois modais de abertura: o de atualização obrigatória e o de
Novidades (ADR 0066), no `ReleaseGate`, que guarda a última versão vista no
aparelho. A votação do nome usa a vaga `idle` do `ReleaseGate`: só aparece quando
não há modal de versão.

## Opções consideradas

1. **Visto guardado no aparelho** (localStorage no desktop/web,
   `expo-secure-store` no app). Igual às Novidades, sem backend. Custo: quem usa
   desktop e web vê o aviso uma vez em cada.
2. **Visto guardado na conta** (tabela e rota novas). Uma vez por pessoa em
   qualquer aparelho, mas backend a mais só para isso.
3. **Item do modal de Novidades.** Quase nada de código, mas vira uma linha de
   lista, sem o destaque pedido.

## Decisão

Opção 1, como uma feature própria (`features/announcements`):

- Uma lista ordenada `ANNOUNCEMENTS` de `{ id, Content }`; o conteúdo desenha o
  próprio modal e recebe `onClose` e `onOpen(path)`.
- Os ids vistos ficam em `salinha.announcements.seen` (array JSON). Valor
  estragado ou storage bloqueado contam como nenhum visto.
- Mostra o primeiro anúncio da lista ainda não visto; fechar de qualquer jeito
  grava como visto.
- O `AnnouncementGate` entra na vaga `idle` do `ReleaseGate`, antes da votação do
  nome (`idle={<AnnouncementGate fallback={<NameVoteGate />} />}`): nunca abre junto
  com a atualização obrigatória nem com as Novidades.
- Aparece também para conta nova: o aviso explica algo que vale para todos. (Mudou: ver a
  emenda.)

Para lançar outro anúncio: criar o conteúdo na pasta da feature e acrescentar
`{ id, news, Content }` no fim da lista, com um id que nunca foi usado (`news`: ver a emenda).

## Consequências

- Sem backend nem migration para anúncios.
- Quem limpa os dados do app ou troca de aparelho vê os anúncios ainda na lista de
  novo. Para evitar isso com um anúncio antigo, basta tirá-lo da lista.
- O app Android repete o mesmo desenho (lista, função pura de próximo anúncio e
  visto no `expo-secure-store`), sem abrir junto com o aviso de atualização do APK.

## Emenda: conta nova só vê o que vale para ela (2026-12-27)

A lista cresceu, e quem acabava de criar a conta via até seis janelas seguidas (sete com a
retrospectiva) contando como novidade o que para ele sempre existiu.

- Cada anúncio pode ter `news`, o dia (`AAAA-MM-DD`, à meia-noite de Brasília) em que virou
  novidade. Conta criada nesse dia ou depois **nunca** o vê; não fica pendente para depois.
  Sem `news`, todo mundo vê.
- Conta nova vê só quatro, por decisão do dono: a campanha de apoio (enquanto aberta), os
  servidores de jogos, as Salinhas em Jogo e a IA que cria servidores. Ficam de fora o tema de Natal (2026-12-15), o
  rank global (2026-12-10), o Cobbleverse (2026-12-13) e a retrospectiva.
- A retrospectiva usa 2026-12-27, o dia desta regra, e não o da abertura (28/12): quem já
  tinha conta antes continua recebendo o convite.
- A idade vem do `created_at` da própria conta, que já está na sessão. Entre entrar e a conta
  chegar do servidor, nenhum anúncio abre, para não piscar um que não é para ela. Conta sem
  essa data vê tudo, como antes.
- Os avisos enviados pelo time (ADR 0093) não mudam.

Consequência: a regra olha a conta, não o aparelho. Quem criou a conta entre a data de um
anúncio e esta mudança também deixa de vê-lo num aparelho novo.
