# 0120. Estatísticas do servidor em agregados fechados uma vez por dia, com piso de 5 pessoas

- Status: aceito
- Data: 2026-12-21

## Contexto

Quem gerencia o servidor quer saber se ele cresce, se as pessoas conversam e quais canais usam,
em 7, 30 e 90 dias. As forças:

- **VPS pequena**: abrir a tela não pode contar a tabela de mensagens.
- **Só agregados**: a tela nunca mostra pessoa por pessoa, e um recorte com pouca gente entrega
  quem é mesmo sem o nome.
- **Pessoas distintas não somam**: 4 pessoas por dia num canal podem ser 4 ou 28 na semana. O
  piso de 5 pessoas precisa da conta do período inteiro, não da soma dos dias.
- **Histórico desigual**: o banco tem as mensagens e a data de entrada de quem ainda é membro.
  Não tem quem saiu nem o tempo em voz.

## Opções consideradas

1. **Contar na hora, com cache.** Sem estado novo, mas lê 180 dias de mensagens a cada abertura e
   não responde sobre saídas e voz.
2. **Somar por gatilho a cada mensagem** (como o nível do servidor, ADR 0016). Sempre em dia, mas
   põe mais uma escrita no caminho de toda mensagem e obriga a descontar as apagadas.
3. **Fechar o dia uma vez, por um processo** (rollup): lê só as mensagens daquele dia, pelos
   índices que já existem, e grava os totais. A voz e a entrada/saída de membros, que não têm histórico, são
   anotadas quando acontecem.

Para as pessoas distintas: (a) só o máximo diário, que quase nunca chega a 5 num servidor pequeno;
(b) HyperLogLog, que é uma extensão nova e aproxima justo onde o número é pequeno; (c) uma linha
por pessoa, dia e canal, apagada quando o maior período acaba.

## Decisão

Opção 3 com (c), em `internal/serverstats`.

- **O dia é o de Brasília** e fecha 5 minutos depois da meia-noite. A tela vai até ontem: comparar
  um dia pela metade com dias inteiros mostraria queda onde não há.
- **Tabelas**: `server_stats_days` (membros, entradas, saídas, mensagens, pessoas ativas, voz),
  `server_stats_channels` e `server_stats_hours` guardam só totais, por 180 dias (90 e os 90 de
  comparação). `server_stats_people` diz em que dia, canal e horas cada pessoa participou; serve
  só para contar pessoas distintas, nunca sai na API, some com a conta e é apagada em 90 dias.
- **Entradas e saídas** vêm de um gatilho em `server_members`, que pega sair, expulsar, banir e
  excluir a conta. Ele só insere uma linha sem dizer quem (`server_stats_moves`), somada e apagada
  no fechamento. Criar o servidor não conta como entrada. A tabela não tem FK: a trava em `servers`
  dava deadlock entre sair de um servidor e apagá-lo.
- **Voz**: as fotos das calls sem quem está há 10 min sem falar (ADR 0010), a mesma
  noção de AFK do XP; aqui quem está mudo ou sozinho também conta. Fica em memória e é gravada a cada minuto. Visitante e bot não contam em nada.
- **Pessoa ativa**: escreveu ou esteve em voz naquele dia.
- **Voltaram depois**: das entradas, que parte participou entre o 7º e o 13º dia (a janela que o
  Discord usa). Cada dia de entrada é avaliado uma vez, 13 dias depois. Sai de 10 em 10 por cento:
  com o número exato, comparar a tela de dois dias seguidos diria se uma pessoa voltou.
- **Passado**: 180 dias preenchidos em segundo plano, um dia por vez, do mais novo para o mais
  velho, com pausa. Até onde foi fica no banco: reiniciar continua de onde parou.
- **Desde quando conta**: voz e saídas começam no dia em que a migration roda. As entradas de antes
  são só de quem ficou, e as pessoas ativas de antes são só as que escreveram. Por isso a
  comparação desses números só aparece quando o período anterior inteiro já foi contado. A de
  mensagens aparece desde o começo, com o aviso de que as apagadas antes não entram.
- **Piso de 5 pessoas** no período: canal ou horário com menos que isso não sai do servidor, e quem
  "voltou depois" só aparece com 5 ou mais pessoas (não entradas: quem entra e sai cinco vezes é uma). A API não diz quantos canais ficaram de fora.
- **Canais**: só os que quem olha pode ver, conferido no servidor. Os totais do servidor incluem
  todos os canais, e a tela diz isso.

### O que acontece com o que é apagado

| O que some | O número |
|---|---|
| Mensagem apagada antes de o dia fechar | não entra |
| Mensagem apagada depois (também a temporária) | continua contada: é o que aconteceu naquele dia |
| Canal, depois de o dia fechar | sai da lista de canais; os totais do servidor ficam |
| Canal, no mesmo dia | as mensagens e quem participou nele não entram; o tempo em voz fica |
| Conta | as linhas da pessoa somem; os totais ficam e a exclusão conta como saída |
| Servidor | tudo some junto |

## Consequências

- Abrir a tela não toca em `messages`: lê até 180 dias de totais, os membros e uma linha por pessoa,
  dia e canal do período. Num servidor de 300 pessoas ativas por dia, em 90 dias, é a parte mais cara
  (décimos de segundo). Se pesar, dá para guardar o resultado até o próximo fechamento.
- Os números aparecem com um dia de atraso, e um servidor criado hoje só tem gráfico amanhã.
- O passado preenchido não vê o que já tinha sido apagado, então pode ficar abaixo do real.
- Quem tem Gerenciar servidor mas não vê algum canal consegue, por subtração, quantas mensagens e
  quantas pessoas ativas houve por dia no que não vê (com um canal oculto só, é o dele). Não aparece
  quem nem o quê. Aceito: somar só os canais visíveis daria a cada gerente um total diferente do
  mesmo servidor.
- Quem entra e sai várias vezes conta em cada uma. Até 1 min de voz se perde se o processo cair.
- `server_audit_log` também tem saídas, mas é registro de moderação, não vê conta excluída e apaga
  em 90 dias: não serve de fonte.

## Fontes

- [Server Insights do Discord: volta entre 7 e 14 dias, só dias completos, somas que não batem entre períodos](https://support.discord.com/hc/en-us/articles/360032807371)
- [Citus: tabelas de rollup e por que pessoas distintas não somam](https://docs.citusdata.com/en/v12.1/articles/efficient_rollup.html)
- [Oregon Health Authority: agregar e suprimir contagens pequenas](https://www.oregon.gov/oha/PH/DISEASESCONDITIONS/COMMUNICABLEDISEASE/Documents/Guidelines-for-Reporting-Small-Numbers-to-Protect-Confidentiality-March-2015.pdf)
- Padrão do repo: ADR 0010 (AFK), ADR 0016 (nível do servidor), `internal/serverobs` (coleta e retenção)
