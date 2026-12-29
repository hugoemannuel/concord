# Eventos do servidor

Marque eventos com horário, repetição, jogo e lembretes; confirme presença para entrar na sala privada e receber os avisos.

## Onde abrir

Clique no nome do servidor no topo da barra lateral e escolha **Eventos**. O painel abre em uma janela (modal) com a lista de eventos do servidor. No celular, você também pode tocar no calendário no topo da lista de canais.

Todos os membros veem a lista, abrem o detalhe de um evento e respondem **Vou** ou **Não vou**. Quem pode criar, editar e cancelar eventos é definido pelo dono em **Configurações do servidor → Eventos** (veja [Permissões de eventos](#permissoes-de-eventos)).

![Painel Eventos do servidor com lista, detalhe do evento, botões Vou e Não vou, lista de quem vai e editar/cancelar](/ajuda/imagens/eventos-servidor.webp)

## Lista e detalhe do evento

Na lista, cada evento aparece com título, data e hora, jogo (quando houver) e quem vai. Ao abrir um evento, o detalhe mostra:

- Banner, título e contagem de quem **vai**.
- Quando começa, a recorrência, a duração e o horário de término.
- Se a sala do evento já abriu (ou que abre na hora marcada).
- Jogo, descrição e os botões **Vou** e **Não vou**.
- A lista de quem confirmou presença.
- Para quem tem permissão, os botões **Editar** e **Cancelar evento**.

Clicar de novo na resposta tira a sua resposta. Sem resposta, você não recebe os avisos do evento. As respostas valem só para a ocorrência atual: quando ela termina, a próxima começa sem respostas.

## Criar ou editar um evento

Clique em **Criar evento** para abrir o formulário **Novo evento** (ou **Editar evento**). Os campos são:

- **Banner**: imagem PNG, JPEG ou WEBP de até 10 MB (opcional).
- **Título** e **Descrição (opcional)**.
- **Quando começa**: data e hora do início.
- **Duração**: 30 min, 1 h, 2 h, 3 h ou 4 h.
- **Jogo** (opcional): escolha um jogo conhecido ou **Outro jogo…** (até 64 caracteres).
- **Repetir**: **Não repete**, **Todo dia**, **Toda semana** ou **Todo mês**. Quando repete, **Termina** pode ser **Nunca**, **Em uma data** ou **Depois de algumas vezes**. No mês que não tem o dia escolhido, vale o último dia.
- **Avisos**: escolha até 2 antecedências entre 1 dia, 1 hora, 30, 15, 10 e 5 minutos antes.
- **Salvar evento**.

> **Dica:** o aviso na hora de começar é sempre enviado; não precisa marcar.

## Avisos e sala do evento

Quem respondeu **Vou** recebe mensagens do Salinha Bot na DM nas antecedências escolhidas e quando o evento começa.

Na hora marcada, a Salinha cria uma sala privada para o evento com um canal de voz e um de texto, chamados `evento-<título>` e `evento-<título>-chat`. Esses canais ficam visíveis para quem confirmou presença e para o organizador:

- Quem confirmar presença depois entra na sala na hora.
- Quem desistir sai da sala (o organizador não sai).
- Ao terminar a duração, a chamada é encerrada, os dois canais são apagados e o histórico do chat some.

> **Atenção:** os canais do evento são gerenciados pela Salinha. Não é possível renomeá-los, apagá-los, mudar permissões nem escolhê-los como canal principal.

## Evento em andamento

Enquanto o evento está acontecendo, só dá para mudar **Título**, **Descrição** e **Banner**; os demais campos ficam desabilitados com o aviso "O evento está em andamento: só dá para mudar título, descrição e banner.".

- **Editar** permite ajustar os campos permitidos.
- **Cancelar evento** pede confirmação ("Cancelar este evento para todos?") e fecha a sala na hora.
- Se o evento tem jogo, quem confirmou presença e estiver jogando esse jogo agora ganha o selo **Jogando** na lista de presença durante a ocorrência.

## Repetição e cancelamento

Cada ocorrência de um evento repetido abre e apaga a sua própria sala. As respostas de presença são por ocorrência.

> **Aviso:** cancelar um evento repetido cancela o evento inteiro para todos, e não só a próxima ocorrência.

## Permissões de eventos

Em **Configurações do servidor → Eventos**, o dono escolhe cargo a cargo o que cada um pode fazer (**criar**, **editar**, **excluir**) e quem pode **configurar eventos** (abrir essa seção). Cargos sem nada marcado não podem fazer nada, e ter o cargo **Administrador** não libera a seção automaticamente. O dono sempre pode tudo.

Para bots, webhooks e plugins do servidor, veja [Eventos, bots, webhooks e plugins](/ajuda/servidores/eventos-bots-e-plugins/).
