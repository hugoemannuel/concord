# 0108. Presentes de Natal sorteados e contados no servidor, com badge e bônus de XP

- Status: aceito
- Data: 2026-12-18
- Complementa: [0101](0101-tema-sazonal-de-natal.md) e [0090](0090-eventos-de-xp-sorteados.md)

## Contexto

Os presentes do tema de Natal (ADR 0101) eram enfeite: sorteados no cliente,
estouravam em fogos e não valiam nada. O dono pediu um Papai Noel dourado super
raro, presentes mais raros com animação maior e um badge por presentes pegos,
cujo último nível dá um bônus de XP no dia de Natal, somado ao evento do
feriado. O último nível tem de ser muito difícil, mas possível.

Forças: o bônus mexe no XP, que tem ranking global, então a contagem não pode
ser forjável; o servidor não vê a tela de ninguém; o tema dura três semanas e
não vale infraestrutura nova; sem dependência nova; o app antigo e o visitante
continuam vendo os presentes; o Android não tem o tema.

## Opções consideradas

1. **O cliente sorteia e avisa o que pegou** (quantidade e raridade). Simples,
   mas qualquer um manda "peguei 1000 dourados" com um pedido só.
2. **O cliente sorteia, o servidor só limita a taxa.** Segura a quantidade, mas
   não a raridade: quem forja diz que todo presente era dourado.
3. **O servidor sorteia a leva e confere cada presente pego.** O cliente pede a
   leva, mostra e avisa o id do que foi clicado; o servidor guarda os ids
   pendentes, com prazo, e cada um vale uma vez. É o padrão "o servidor decide,
   o cliente só pede" das referências.

Onde guardar os pendentes: (a) tabela nova; (b) **memória do backend**, que é
um processo só.

## Decisão

Opção 3 com (b), no domínio novo `internal/natal`.

- **Leva:** `POST /api/natal/presentes/leva` sorteia de 1 a 3 presentes, cada um
  raro com 8%; em 1,5% das levas vem o Papai Noel dourado, com um único presente
  dourado. No máximo uma leva a cada 110 s por conta (o relógio do cliente é de
  2 a 5 min). Uma leva nova descarta os pendentes da anterior.
- **Pegar:** `POST /api/natal/presentes/:id/pegar` vale uma vez, até 60 s depois
  da leva, e soma os pontos: comum 1, raro 3, dourado 10.
- **Quem conta:** só conta real (não é bot nem visitante e confirmou o e-mail),
  a mesma regra do `badge`. Os outros recebem 403 e veem a leva de enfeite.
- **Temporada:** a da camada do tema (01/12/2026 a 05/01/2027, Brasília). Fora
  dela nada conta e o badge deixa de ser alcançável para quem não tem.
- **Badge** `presentes` ("Presentes de Natal"), pela contagem do `badge`
  (`user_badge_stats.gifts_caught`, o caminho do DJ e do Barulhento): 10, 50,
  150, 400 e 1000 pontos. O desbloqueio sai pelo aviso de badge que já existe.
- **Bônus de XP:** `level.PersonalBonus`, implementado pelo `natal`. No dia
  25/12 (Brasília), quem tem 1000 pontos ganha +1x somado ao multiplicador do
  evento (feriado 3x vira 4x), e o buff da call multiplica por cima. Fora do
  dia o `natal` nem consulta o banco.
- **Cliente** (`features/seasonal`): o relógio dos presentes pede a leva; erro
  de rede, servidor antigo ou conta sem direito caem na leva de enfeite, que
  não conta. O raro e o dourado têm arte, aura e fogos próprios, e o estouro
  mostra quanto o servidor contou. A faixa do evento de XP mostra o
  multiplicador já somado.

Conta do último nível: com a janela em foco e pegando tudo dá uns 42 pontos por
hora; uma pessoa atenta fica perto de 30. Os 1000 pontos pedem cerca de 33
horas de app em foco, quase 5 por dia do lançamento até o Natal.

## Consequências

- Não dá para inventar presente nem raridade. Um robô ainda consegue pegar tudo
  o que o servidor sorteia, no ritmo máximo (cerca de 1000 pontos por dia sem
  parar): o servidor limita o teto, não prova que há uma pessoa olhando.
- Os pendentes ficam em memória: reiniciar o backend (um deploy) perde no
  máximo a leva que estava caindo, e o presente clicado nela não conta.
- Conta com e-mail não confirmado vê os presentes caírem e eles não contam.
- Em dois aparelhos ao mesmo tempo, só um recebe a leva; o outro fica sem
  presentes naquela vez.
- O bônus consulta o banco a cada tick do XP no dia 25, só para quem está em
  call.
- A temporada é de 2026: outro ano pede datas novas (em `badge.PresentesFim` e
  na camada do tema) e uma decisão sobre zerar ou não a contagem.
- A arte nova (trenó dourado, presentes raro e dourado e os cinco níveis do
  badge) foi gerada com GPT Image 2 (via fal.ai), na conta do dono, a partir da
  arte que já estava no app.

## Fontes

- AccelByte, "Server authoritative logic to prevent cheating": https://accelbyte.io/blog/server-authoritative-logic-to-prevent-cheating
- Unity Cloud Code, "Server authority": https://docs.unity.com/en-us/cloud-code/latest/server-authority
- Roblox DevForum, "Exploit proof item system" (o servidor confere cada item pego): https://devforum.roblox.com/t/explot-proof-item-system/3254544
- Muse, "Anti-cheat" (o servidor gera a sequência de itens e confere os ids pegos): https://ndmt1at21.github.io/muse/concepts/anti-cheat
