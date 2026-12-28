# Cargos e permissões

Entenda como funcionam o dono do servidor, o cargo @everyone, a hierarquia, as cores e ícones de cargo e o cálculo de permissões por servidor, categoria e canal.

## O dono do servidor

Quem cria o servidor é o **dono**. Ser dono não é um cargo comum: é um nível absoluto vinculado à conta.

- Pode realizar qualquer ação no servidor sem precisar de nenhum cargo e ignora restrições de canais (com exceção da confirmação de idade em canais 18+).
- Está acima de toda a hierarquia: pode editar cargos, expulsar, banir, castigar e alterar apelidos de qualquer membro.
- Nunca pode ser expulso, banido, castigado ou ter apelido e cargos alterados por outra pessoa, nem mesmo por alguém com **Administrador**.
- Aparece na lista de membros com uma **coroa** ao lado do nome e pode dar ou tirar cargos de si mesmo para escolher cor e agrupamento.

> **Detalhe em chamadas de voz:** A moderação de voz (silenciar, ensurdecer, mover e desconectar) segue a posição do cargo na lista sem imunidade especial para o dono. Se o dono quiser ficar protegido contra moderadores de voz, basta atribuir a si mesmo um cargo acima dos cargos de moderação.

## Cargos padrão: @everyone e Bots

Todo servidor recém-criado começa com dois cargos fixos:

- **`@everyone`**: todos os membros pertencem a ele automaticamente (posição `0`). Não pode ser apagado nem renomeado e define a base do que qualquer pessoa pode fazer ao entrar.
- **`Bots`**: cargo fixo usado pelos bots adicionados ao servidor.

Não existe mais um cargo "Moderador" criado automaticamente. Você pode criar quantos cargos quiser em **Configurações do servidor → Cargos** (exige **Gerenciar cargos**).

No celular, o caminho é o mesmo. Toque num cargo para abrir as abas **Permissões**, **Exibição** e **Membros**, e use os botões de subir e descer para mudar a ordem dos cargos.

## Personalização: cor, ícone e menção de cargo

Na aba **Exibição** de cada cargo (exceto `@everyone`), quem tem **Gerenciar cargos** pode configurar:

- **Cor**: escolha entre cor **lisa**, **degradê** (duas cores) ou **holográfica** (três cores). O membro recebe a cor do cargo mais alto dele que tiver cor definida. O estilo de nome escolhido pela própria pessoa no perfil continua tendo prioridade sobre a cor do cargo.
- **Ícone do cargo**: envie uma imagem quadrada (`PNG`, `JPEG` ou `WEBP`, até 256 KB, sem animação) ou escolha um emoji comum. No celular, use **Enviar imagem** ou **Escolher emoji**. O ícone aparece ao lado do nome no chat e na lista de membros, valendo o do cargo mais alto que possuir ícone.
- **Permitir que qualquer pessoa mencione este cargo**: quando ligado, qualquer membro pode marcar o cargo com `@nome-do-cargo`, mesmo sem a permissão **Mencionar @all, @here e cargos**.
- **Atribuir automaticamente a novos membros**: quando ligado, todo novo membro recebe este cargo automaticamente ao entrar no servidor (não afeta quem já está no servidor, e bots não recebem). Vários cargos podem ter a opção ligada ao mesmo tempo. Por segurança, apenas o **dono** ou membros com **Administrador** podem alterar essa opção (respeitando a hierarquia), e cargos com permissão de **Administrador** (assim como `@everyone`, `Bots` e cargos próprios de bots) não podem ser automáticos.

![Editor de Cargos com hierarquia, cor, ícone e opções de exibição](/ajuda/imagens/servidor-cargos.webp)

### Como funciona a menção de cargo

Ao digitar `@` no chat, os cargos aparecem com a bolinha colorida e a etiqueta **Cargo**. O texto usa o handle do cargo em minúsculas e com hífens no lugar de espaços (por exemplo, "Equipe de Suporte" vira `@equipe-de-suporte`).

- Quem tem **Mencionar @all, @here e cargos** no canal pode mencionar qualquer cargo mencionável; os demais, apenas cargos abertos para menção.
- Há um limite anti-spam de um aviso em massa por autor, por canal, a cada 30 segundos.
- Cada pessoa pode ativar **Ignorar menções de cargo** nas notificações do servidor, separado de ignorar `@all` e `@here`.

## Hierarquia de cargos

A ordem dos cargos na lista de **Configurações do servidor → Cargos** define quem tem autoridade sobre quem. Quanto mais alto o cargo estiver na lista, maior o seu nível.

- **Gerenciar cargos**: você só pode editar, dar ou remover cargos que estejam **abaixo** do seu cargo mais alto, e só pode conceder permissões que você mesmo possui (quem tem **Administrador** pode conceder todas).
- **Expulsar, banir e castigar**: só funcionam em membros cujo cargo mais alto seja **menor** que o seu. Mesma posição não permite agir.
- **Alterar apelidos e moderar chamadas de voz**: funcionam em membros com cargo mais alto **igual ou menor** que o seu.
- **Administrador**: concede todas as permissões e ignora regras de canal, mas **ainda respeita a hierarquia**. Um administrador só expulsa, bane ou edita cargos de quem está abaixo do cargo mais alto dele.

> **Dica:** Organize os cargos da equipe no topo da lista e os cargos decorativos (cores, jogos, notificações) abaixo deles.

## Como as permissões são calculadas

Quando um membro tenta fazer algo em um canal, a Salinha calcula o acesso nesta ordem:

1. Parte das permissões do **`@everyone`**.
2. Soma todas as permissões dos **cargos** que o membro possui.
3. Se o membro for o **dono** ou tiver **Administrador**, recebe acesso total e ignora sobrescritas de canal.
4. Aplica as **sobrescritas do canal** (e da categoria, se houver), onde negar remove e permitir libera, nesta ordem:
   1. Sobrescrita do `@everyone`.
   2. Sobrescritas dos cargos do membro (se algum cargo permite, a permissão vale).
   3. Sobrescrita específica do membro (vence todas as anteriores).

Algumas permissões dependem de outras para funcionar:

- Sem **Ver canais** (na categoria ou no canal), nenhuma outra permissão vale naquele canal.
- Sem **Enviar mensagens**, também ficam bloqueados **Enviar arquivos**, **Mencionar @all, @here e cargos** e **Enviar mensagens TTS**.
- Em voz, sem **Conectar**, não é possível falar, transmitir, usar mesa de áudio ou moderar a chamada.

## Resumo das permissões

### Geral

| Permissão | O que permite fazer |
|---|---|
| **Ver canais** | Ver o canal na barra lateral e acessar seu conteúdo |
| **Gerenciar canais** | Criar, editar, reordenar e apagar canais e categorias, além de configurar modo lento (e ficar isento dele) |
| **Gerenciar cargos** | Criar e editar cargos abaixo do seu, atribuir cargos a membros e editar permissões de canais |
| **Gerenciar servidor** | Editar perfil, tag, fundo, convites, boas-vindas, bots, webhooks, plugins, estatísticas e visibilidade |
| **Ver registro de auditoria** | Consultar o histórico de ações administrativas e de moderação dos últimos 90 dias |
| **Criar convite** | Convidar amigos, ver o código do servidor e listar convites pendentes |
| **Adicionar emojis / figurinhas / sons** | Enviar novos emojis (até 250 por servidor), figurinhas ou sons da mesa de áudio e editar/apagar os próprios |
| **Gerenciar expressões** | Editar e apagar emojis, figurinhas e sons enviados por qualquer membro |

### Membros

| Permissão | O que permite fazer |
|---|---|
| **Alterar o próprio apelido** | Trocar o próprio nome exibido no servidor |
| **Gerenciar apelidos** | Alterar o apelido de membros com cargo igual ou menor que o seu |
| **Expulsar membros** | Remover um membro do servidor (ele pode voltar com um novo convite) |
| **Banir membros** | Remover e impedir o retorno do membro até que seja desbanido |
| **Administrador** | Libera todas as permissões do servidor e ignora sobrescritas de canal (inclui o aviso e a gestão de **Pedidos de entrada** e **Denúncias**) |

### Texto

| Permissão | O que permite fazer |
|---|---|
| **Enviar mensagens** | Escrever em canais de texto, no chat de voz e criar posts em fóruns |
| **Enviar arquivos** | Anexar imagens, vídeos e documentos nas mensagens |
| **Adicionar reações** | Adicionar novas reações às mensagens |
| **Ver histórico** | Ler mensagens enviadas antes de abrir o canal |
| **Usar emojis e figurinhas de outros servidores** | Usar emojis e figurinhas de outros servidores em mensagens e reações |
| **Mencionar @all, @here e cargos** | Notificar todo o canal e mencionar qualquer cargo mencionável |
| **Enviar mensagens TTS** | Usar `/tts` para leitura em voz para quem está em call no servidor (até 200 caracteres, uma a cada 10 s) |
| **Gerenciar mensagens** | Apagar mensagens de outros membros, fixar mensagens, encerrar enquetes e ficar isento do modo lento |

### Voz

| Permissão | O que permite fazer |
|---|---|
| **Conectar** | Entrar em canais de voz |
| **Falar** | Usar o microfone na chamada |
| **Transmitir** | Ligar a câmera ou compartilhar a tela |
| **Usar mesa de áudio** | Tocar sons na chamada de voz |
| **Silenciar / Ensurdecer / Mover / Desconectar membros** | Moderar participantes na chamada e aplicar castigos correspondentes |
| **Convidar visitantes** | Gerar links temporários para alguém de fora entrar apenas naquela chamada |
| **Trancar sala de voz** | Trancar e destrancar a sala de voz e aprovar ou recusar quem pedir para entrar |
