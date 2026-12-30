# Membros, convites e moderação

Gerencie a entrada de novas pessoas, configure boas-vindas e pedidos de entrada, organize membros e apelidos e use ferramentas de moderação como castigo em call, banimentos, denúncias e registro de auditoria.

## Membros e apelidos

A seção **Membros** (disponível para quem tem **Gerenciar cargos**, **Expulsar membros**, **Banir membros** ou **Gerenciar apelidos**) concentra a lista completa de pessoas no servidor. Na própria coluna lateral de membros do servidor (ou na gaveta de membros no celular), você também pode usar o campo **Filtrar membros** para encontrar alguém rapidamente por nome, apelido ou `@usuario`.

Por lá, conforme suas permissões e sua posição na hierarquia, você pode:

- **Adicionar ou remover cargos** abaixo do seu cargo mais alto.
- **Alterar apelidos** de membros com cargo igual ou menor que o seu (com **Gerenciar apelidos**).
- **Expulsar** ou **banir** membros abaixo do seu cargo mais alto.

![Lista de Membros nas configurações do servidor com cargos e ações de moderação](/ajuda/imagens/servidor-membros.webp)

Todo membro pode personalizar o próprio perfil por servidor (avatar, banner, cor, estilo do nome, pronomes, sobre mim, links, tema, faixa e moldura) sem precisar de permissão. Apenas a troca do próprio apelido depende da permissão **Alterar o próprio apelido** — e um apelido definido pela moderação não some se a pessoa apagar o perfil do servidor.

## Convites, Boas-vindas e Pedidos de entrada

### Convites

- Qualquer pessoa com **Criar convite** pode convidar amigos, copiar o código do servidor e ver convites pendentes.
- Em **Configurações do servidor → Convites** (exige **Gerenciar servidor**), você gerencia o link próprio do servidor, cria convites com prazo de validade e pode redefinir o código de convite quando quiser invalidar o link antigo.

### Boas-vindas

Em **Boas-vindas** (exige **Gerenciar servidor**), você monta a tela de apresentação para quem acaba de chegar ao servidor, incluindo mensagem de boas-vindas, regras da comunidade e perguntas iniciais.

### Pedidos de entrada

Quando o servidor aparece no rank global e recebe solicitações de pessoas interessadas em participar, elas chegam na seção **Pedidos de entrada** (exige **Administrador** ou ser dono do servidor). Ali você pode revisar e aprovar ou recusar cada pedido. Se a pessoa tiver registros de má conduta em outros servidores, eles aparecem junto do pedido. O indicador vermelho de notificação no ícone do servidor e o aviso no topo da lista de canais também aparecem apenas para administradores e para o dono.

### Visitantes em chamadas de voz

Se você quiser chamar alguém de fora apenas para uma call, sem torná-lo membro do servidor, use **Convidar visitantes** dentro do canal de voz (essa permissão vem desligada no `@everyone` por padrão).

- Você escolhe a validade do link (`2 h`, `6 h`, `12 h` ou `1 dia`) e define se o visitante pode **Falar** e usar **Câmera e tela** (ouvir e assistir vêm liberados).
- O visitante entra somente naquela chamada e não vê canais de texto, lista de membros nem outros servidores.
- Quem tem **Convidar visitantes** ou **Desconectar membros** no canal pode listar e revogar links ou expulsar visitantes antes do prazo.
- No celular, entre no canal de voz e toque em **Convidar visitante**, no topo da chamada.

## Expulsão e Banimentos

- **Expulsar**: remove o membro imediatamente do servidor. Se receber outro convite válido, ele pode voltar.
- **Banir**: remove o membro e bloqueia o retorno dele por qualquer convite ou link de visitante.

Todos os usuários banidos ficam listados em **Configurações do servidor → Banimentos** (exige **Banir membros**), onde é possível consultar a lista e **desbanir** alguém quando necessário.

### Motivo e registro de má conduta

Ao expulsar ou banir, no computador ou no celular, você escolhe o motivo:

- **Má conduta**: conte o que aconteceu e envie de 1 a 4 imagens de prova (`PNG`, `JPG`, `GIF` ou `WebP`, até 5 MB cada). Isso cria um registro.
- **Outro motivo**: expulsa ou bane sem criar registro.

Quando essa pessoa pede para entrar em outro servidor, quem analisa o pedido vê o registro, com o motivo e as provas. Ela não é avisada de que ele foi visto.

Os registros feitos pelo seu servidor ficam em **Configurações do servidor → Banimentos**, em **Registros de má conduta**. Use **Retirar** para apagar um deles. Ao desbanir alguém que tem registro, você escolhe entre **Desbanir e retirar** e **Só desbanir**.

## Moderação em chamadas de voz e Castigo

Em chamadas de voz, moderadores com as permissões **Silenciar**, **Ensurdecer**, **Mover** ou **Desconectar membros** podem agir sobre participantes com cargo igual ou menor que o seu.

### Castigo na call

O **castigo** restringe temporariamente um membro em todos os canais de voz do servidor, removendo uma ou mais ações: **falar**, **escutar** ou **entrar na call** (quem estiver na call sai na hora). Os prazos disponíveis são `1 min`, `5 min`, `10 min`, `30 min` e `1 h`.

Existem duas formas de aplicar castigo:

1. **Castigo direto**: exige a permissão de moderação de voz correspondente a cada efeito (falar pede **Silenciar membros**, escutar pede **Ensurdecer membros** e entrar pede **Desconectar membros**) e só vale para quem tem cargo mais alto **menor** que o seu. Quem tem a permissão também pode retirar o castigo antes do prazo.
2. **Votação na call**: qualquer membro na chamada com cargo mais alto **maior** que o do alvo (ou o dono) pode abrir uma votação contra outro membro da mesma call.
   - Precisa de pelo menos **3 pessoas na call** (no mínimo 2 votantes, pois o alvo não vota nem entra na conta).
   - Votam apenas os membros do servidor que já estavam na chamada quando a votação começou (visitantes não abrem nem votam).
   - A votação dura `60 s` e passa com **mais da metade** dos votos. Quem abre já vota sim e aguarda `30 s` antes de abrir outra.

> **Importante:** O dono nunca pode receber castigo e ninguém pode castigar a si mesmo. O castigo termina automaticamente ao fim do prazo e fica registrado no **Registro de auditoria**.

## Denúncias e Registro de auditoria

### Denúncias

A seção **Denúncias** é visível para quem tem a permissão **Administrador** (e para o dono). Ela centraliza as denúncias enviadas por membros aos administradores do servidor para análise e providências.

### Denunciar um servidor

Encontrou um servidor com conteúdo que não deveria estar na Salinha? A denúncia vai direto para a equipe da Salinha:

- **Pelo que acontece no servidor**: abra o menu do servidor e escolha **Denunciar servidor**.
- **Pela imagem, capa ou nome**: abra o perfil do servidor, inclusive pelo rank global, e escolha **Denunciar imagem, capa ou nome**.

Escolha o motivo e envie. Quem administra o servidor não vê quem denunciou. Você pode ter uma denúncia em análise por servidor de cada vez, e as opções não aparecem para o dono no próprio servidor.

### Servidor suspenso pela equipe da Salinha

Quando a equipe da Salinha suspende um servidor, o acesso a canais, mensagens, chamadas e convites é bloqueado na hora (quem estiver numa chamada daquele servidor sai automaticamente):

- O servidor continua visível na sua barra lateral com um aviso de suspensão.
- Ao abrir o servidor, todos os membros veem o motivo informado pela equipe.
- Membros comuns podem usar o botão **Sair do servidor** para removê-lo da barra lateral.
- Se a equipe reativar o servidor depois, canais, mensagens e cargos voltam ao normal.

### Conta suspensa ou banida na Salinha inteira

A equipe da Salinha e os **moderadores globais**, pessoas escolhidas por ela, podem suspender ou banir uma conta em toda a Salinha, não só em um servidor:

- **Suspensão**: a pessoa sai de todos os aparelhos e não consegue entrar até o prazo acabar. Depois, a conta volta sozinha.
- **Banimento**: não tem data para acabar. Os servidores que a pessoa criou podem continuar no ar.

Quem foi suspenso ou banido vê o motivo ao tentar entrar.

### Registro de auditoria

A seção **Registro de auditoria** (exige **Ver registro de auditoria**, que vem desligada no `@everyone`) mantém o histórico dos **últimos 90 dias** de ações administrativas e de moderação — como alterações de cargos e canais, expulsões, banimentos, castigos e mudanças no servidor — permitindo filtrar por autor e tipo de ação.
