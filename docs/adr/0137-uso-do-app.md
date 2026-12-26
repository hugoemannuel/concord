# 0137. Medir o uso do app em casa: o banco, as rotas e um lote pequeno do app, só com totais no painel

- Status: proposto (a contagem só vai ao ar depois de aprovados os textos de privacidade)
- Data: 2026-12-26
- Complementa: [0029](0029-observabilidade-das-lives.md), [0067](0067-metricas-da-api-e-da-vps.md) e
  [0070](0070-telemetria-de-calls-e-lives-no-android.md) (mesmo painel, mesmo acesso de dev, mesma família `/api/obs/`)

## Contexto

A Salinha tem dezenas de funções e nenhum número de uso: não dá para saber quantas
pessoas voltam, nem o que ninguém usa e só custa manutenção. As tabelas de telemetria
são técnicas (qualidade da live, erro, aparelho) e guardam 14 dias.

Forças:

- **Privacidade primeiro.** Saber que alguém usa uma função já é dado pessoal. Nunca
  conteúdo, nunca com quem, e o painel não pode apontar uma pessoa.
- **VPS pequena.** O painel não pode varrer a tabela de mensagens a cada abertura.
- **O passado já existe.** Mensagem, reação, chamada e enquete estão no banco: dá para
  responder sobre os últimos meses no primeiro dia.
- **Apps antigos continuam em uso.** O que depende do app só conta depois de atualizar.
- Sem dependência nova; nada a terceiros.

## Opções consideradas

1. **Só derivar do banco.** Nada novo no app e passado completo. Mas não vê o que não vira
   linha (busca, câmera, tema, overlay, quem só lê) nem plataforma e versão.
2. **Eventos próprios do app** (uma linha por clique, ou um lote agregado). Vê tudo, mas
   começa do zero, só vale para quem atualizou e, com uma linha por clique, guarda uma
   trilha detalhada de cada pessoa, que é justamente o que não queremos ter.
3. **Ferramenta pronta no nosso servidor.**
   - *PostHog*: funis, retenção e painéis prontos. A instalação própria pede 4 vCPU e 16 GB
     de RAM, com ClickHouse, Kafka, Redis, ZooKeeper e MinIO, sem garantia nem suporte
     ([docs](https://posthog.com/docs/self-host)). Não cabe na VPS.
   - *Umami*: leve (Node e Postgres) e com eventos e retenção
     ([docs](https://docs.umami.is/docs/install)). Mas é mais um serviço para manter, pensado
     para páginas, guarda para sempre até alguém apagar
     ([FAQ](https://docs.umami.is/docs/faq)) e não conhece o que já está no nosso banco, nem a
     exclusão de conta. Na nuvem deles, os dados sairiam daqui.

## Decisão

**As opções 1 e 2 juntas, sem a parte ruim da 2**: cada função sai da fonte mais barata que
a enxerga, e tudo termina na mesma conta por pessoa, dia e função.

- **Três fontes** (`catalog.go`): o que o banco já guarda, contado no fechamento do dia; o
  que passa pelo servidor, contado no roteador e nos eventos de call (vale para qualquer
  versão do app); e só o que resta, contado no app.
- **Lista fechada** de nomes, no servidor e no app, com teste que compara as duas. Nome fora
  dela é ignorado e nunca é gravado. A conta é feita pelo **padrão** da rota, nunca pela URL.
- **App**: um ponto só (`countUse`), soma em memória, um lote a cada 5 min enquanto há uso,
  nada quando não há, falha em silêncio.
- **Fechamento diário**: um dia por vez, com índices BRIN por data (poucos KB). O painel lê
  só os totais.
- **Pessoa ativa** no dia = fez algo que o servidor registra **ou** teve um minuto com a
  janela visível, em foco e com clique, tecla, toque ou rolagem. Bandeja, minimizado e
  parado não contam: um chat fica aberto o dia todo, e contar isso daria 100% de "ativos"
  sem ninguém usando. Bots, visitantes e contas removidas ficam fora.
- **Volta** por semana de cadastro: dia seguinte, 7º ao 13º dia e 30º ao 36º. Faixa de sete
  dias, e não o dia exato, porque muita gente só entra no fim de semana e a base é pequena.
- **"Ninguém usa" só quando dá para afirmar.** Função nova, que só aparece para alguns, que
  ainda não cobre o período ou que ninguém mede tem grupo próprio.

### Privacidade

- Guarda nome da função, dia, vezes, minutos, plataforma e versão. Nunca texto, servidor,
  canal, arquivo, busca, link, com quem, nem qual jogo, música ou plugin.
- Denúncia, bloqueio, canais 18+, apagar histórico, compras e apoio ficaram **fora de
  propósito**, mesmo sendo fáceis de contar: o uso deles diz algo sensível da pessoa.
- O painel só tem totais. De 1 a 4 pessoas vira "menos de 5"; as versões pequenas se juntam;
  o percentual de volta sai de 10 em 10 em grupos de até 50 pessoas.
- **Retenção: 31 dias com a pessoa**, o mínimo para contar pessoas distintas em 30 dias (com
  menos, a mesma pessoa contaria duas vezes) e saber se ela voltou à função. Depois,
  **totais sem ninguém por 2 anos**, para comparar com o mesmo mês do ano anterior.
- Excluir a conta apaga tudo na hora (`ON DELETE CASCADE`). O app não tem exportação de
  dados: o pedido é por e-mail, com a consulta em
  [OBSERVABILIDADE.md](../OBSERVABILIDADE.md#uso-do-app).
- Base legal: legítimo interesse, com aviso na tela de privacidade e na política.

### Em aberto: uma chave para desligar

Recomendação: **ter a chave**, em Privacidade, ligada por padrão. Quem se apoia em legítimo
interesse precisa dar como a pessoa se opor, e hoje só haveria o e-mail. Desligada, ela
para a contagem no app e no servidor, tira a pessoa da conta do banco e dos totais novos e
apaga o que havia. Custo: uma coluna em `users`, uma condição nas consultas e o interruptor
no desktop e no Android. Os percentuais perdem um pouco de precisão se muita gente
desligar. Não foi feita aqui porque é decisão do dono.

## Consequências

- O painel já abre com cerca de quatro meses de passado para o que está no banco; o resto
  conta a partir do deploy ou da atualização do app.
- Função nova precisa de uma linha no catálogo. Sem ela, não aparece no painel.
- Os totais continuam depois que a conta é excluída: não dá para tirar alguém de uma soma
  sem guardar quem era.
- Antes de haver a contagem, quem só lia não aparece como ativo: os números de antes e de
  depois do deploy não se comparam direto.
- Cinco funções continuam sem medida (volume por pessoa, atalhos, corretor, abrir pela
  notificação e prévia de link) e aparecem assim no painel.
