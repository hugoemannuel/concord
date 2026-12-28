# Canais e categorias

Organize as conversas e chamadas do seu servidor com canais de texto, voz e fórum, agrupe assuntos em categorias e ajuste privacidade, modo lento, limite de pessoas e canais 18+.

## Tipos de canal

Ao criar um canal (exige a permissão **Gerenciar canais**), você escolhe entre três formatos:

| Tipo | Como funciona | Recursos principais |
|---|---|---|
| **Texto** | Chat contínuo para mensagens, arquivos, reações, enquetes e tópicos | Modo lento, mensagens temporárias, visualização única, canal 18+ e tópicos |
| **Voz** | Sala de áudio, câmera e compartilhamento de tela, com um chat próprio integrado | Limite de pessoas (1 a 99), trancar sala de voz, mesa de áudio e convite de visitantes |
| **Fórum** | Espaço organizado em posts, onde cada assunto tem título, etiquetas e respostas próprias | Diretrizes do fórum, etiquetas, modo lento por post e canal 18+ |

No canal de voz, o chat integrado funciona como um chat comum: quem tem **Ver canais**, **Ver histórico** e **Enviar mensagens** naquele canal consegue ler e escrever mesmo sem clicar em **Conectar** na chamada.

## Criar, editar, reordenar e apagar canais

Quem tem **Gerenciar canais** pode:

- **Criar** novos canais pelo menu do servidor ou pelo botão de `+` ao lado de uma categoria.
- **Editar** nome, categoria, opções de chat ou voz e regras de privacidade pelo menu do canal.
- **Reordenar** canais e categorias arrastando-os diretamente na barra lateral.
- **Apagar** canais que não são mais necessários.

### No celular

- **Criar**: toque no nome do servidor e escolha **Criar canal** ou **Criar categoria**.
- **Editar ou apagar**: segure o dedo no canal ou no título da categoria para abrir as opções.
- **Organizar arrastando**: segure um canal ou categoria, escolha **Organizar canais** e arraste pela alça. Dá para mudar a ordem ou levar um canal para outra categoria, e a mudança é salva ao soltar.
- **Mover sem arrastar**: nas mesmas opções há **Mover para cima**, **Mover para baixo** e **Mover para categoria**.

![Modal Criar canal com escolha entre Texto, Voz e Fórum, categoria e canal privado](/ajuda/imagens/criar-canal.webp)

## Tópicos e fórum

**Tópicos** (dentro de canais de texto) e **posts** (dentro de canais de fórum) herdam as permissões do canal pai:

- Quem consegue ver o canal vê os tópicos; quem tem **Enviar mensagens** pode criar e responder (no fórum, **Enviar mensagens** permite abrir novos posts).
- Quem criou o tópico ou quem tem **Gerenciar mensagens** pode renomear, fechar e alterar etiquetas.
- Fixar e apagar tópicos ou posts exige **Gerenciar mensagens**.
- Quando um tópico é fechado por alguém com **Gerenciar mensagens**, apenas pessoas com essa permissão podem escrever, reagir ou reabri-lo.
- **Modo lento**, **mensagens temporárias** e **visualização única** seguem a configuração do canal pai. No modo lento, a contagem de tempo é separada por tópico, e abrir um novo tópico ou post usa o intervalo do canal.

### Tópicos no celular

Toque em **Tópicos**, no topo do canal de texto, para ver os ativos e os arquivados ou criar um novo. Para criar a partir de uma mensagem, segure o dedo nela e escolha **Criar tópico**.

### Fórum no celular

- Busque pelo título, ordene por atividade recente ou data de criação, filtre por etiqueta e escolha entre lista e galeria.
- **Novo post** pede título e mensagem, e aceita anexos e até 5 etiquetas.
- Quem gerencia o canal muda as etiquetas e as diretrizes em **Ajustes do fórum**.

## Canais privados

Um **canal privado** é aquele em que o cargo `@everyone` não tem a permissão **Ver canais**. Você pode marcar o canal como privado já na criação ou ajustar depois na aba **Permissões** do canal, liberando apenas os cargos ou membros escolhidos.

Para quem não tem acesso, o canal nem aparece na barra lateral. Se alguém perder o acesso enquanto estiver em uma chamada de voz ou lendo o canal (por exemplo, ao perder um cargo), o servidor remove essa pessoa da sala imediatamente.

## Categorias e categorias privadas

Categorias agrupam canais relacionados na barra lateral e facilitam o controle de acesso em bloco.

### Como funciona uma categoria privada

Ao marcar uma categoria como privada (exige **Gerenciar canais**), o `@everyone` perde **Ver canais** nela e apenas os cargos e membros selecionados conseguem vê-la.

> **Importante:** Um canal dentro de uma categoria só é visível para quem também vê a categoria. Mesmo que um membro tenha permissão direta no canal, ele não verá o canal se não puder ver a categoria (exceto o dono e quem tem **Administrador**).

### Sincronização de permissões

- **Canal vinculado**: criado sem regras próprias, copia automaticamente as permissões da categoria. Alterou a categoria, todos os canais vinculados mudam juntos.
- **Canal com permissão própria**: quando você edita as permissões de um canal individualmente, ele deixa de acompanhar mudanças automáticas da categoria e exibe um aviso. Use **Sincronizar com a categoria** (exige **Gerenciar canais** e **Gerenciar cargos**) para fazê-lo voltar a seguir a categoria.
- **Mover canais**: mover um canal público ou vinculado para dentro de uma categoria faz com que ele herde as regras dela. Já um canal privado movido para uma categoria aberta ou para fora continua privado até você sincronizá-lo manualmente.
- **Excluir uma categoria**: nenhum canal dentro dela é apagado. Os canais ficam soltos no topo da lista e mantêm suas restrições de privacidade.

## Opções de chat e moderação por canal

Na edição do canal, quem tem **Gerenciar canais** encontra controles extras para manter a conversa organizada:

### Modo lento

Define um intervalo mínimo entre mensagens de cada membro naquele canal: desligado, `5 s`, `10 s`, `15 s`, `30 s`, `1 min`, `2 min`, `5 min`, `10 min`, `15 min`, `30 min`, `1 h`, `2 h` ou `6 h`.

- Vale para canais de texto e para o chat do canal de voz.
- Conta mensagens de texto, anexos, áudios, figurinhas, GIFs e `/tts`. Editar mensagens e reagir não contam.
- Quem tem **Gerenciar mensagens** ou **Gerenciar canais** (além do dono e de **Administrador**) fica isento do modo lento.

### Mensagens temporárias e visualização única

Nos canais de texto, você também pode habilitar **mensagens temporárias** (que desaparecem após o prazo definido) e **visualização única** para mídias enviadas no canal.

### Canal 18+

Marcar um canal de texto, voz ou fórum como **18+** adiciona o selo `18+` ao lado do nome:

- Para abrir o canal pela primeira vez, cada pessoa precisa confirmar que tem 18 anos ou mais (inclusive o dono e administradores).
- Contas com data de nascimento indicando menos de 18 anos não conseguem entrar.
- Mensagens de canais 18+ só podem ser encaminhadas para outros canais 18+, notificações não exibem o conteúdo da mensagem e visitantes de chamada não entram em canais de voz 18+.

### Limite de pessoas e trancar sala de voz

Nos canais de voz, você pode configurar um **limite de pessoas** de `1` a `99`:

- Quando a sala enche, novos membros não conseguem entrar.
- Quem tem **Mover membros**, quem foi movido por um moderador e quem caiu da call e volta em até 2 minutos pode passar do limite. Visitantes entram na conta; bots não.
- Diminuir o limite não expulsa quem já está na chamada.

Se quiser controlar quem entra na hora, quem tem a permissão **Trancar sala de voz** pode trancar e destrancar a call e aceitar ou recusar pedidos de entrada diretamente pela sala.
