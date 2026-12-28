# Música na call com o Maestro

Aprenda a pedir músicas pelo chat, montar a fila e usar o painel do Maestro para controlar o que toca na chamada de voz.

## O que é o Maestro

O **Maestro** é o bot de música da Salinha. Quando alguém pede uma música, ele entra no canal de voz em que você está e toca a fila para todo mundo na call. Na lista de participantes ele aparece com a marca **BOT**.

Para usar o Maestro:

- Esteja em um **canal de voz** de um servidor.
- Digite o comando em um **canal de texto desse mesmo servidor** — em mensagem direta (DM) os comandos não funcionam.

> Se o dono do servidor removeu o Maestro, o comando responde avisando que ele foi removido. Só o dono pode adicioná-lo de volta nas configurações do servidor.

## Comandos

| Comando | Apelidos | O que faz |
|---|---|---|
| `/play <link ou nome>` | `/p`, `/tocar` | Toca ou põe na fila uma música, um link do YouTube ou uma playlist |
| `/skip` | `/s`, `/pular` | Pula a sua música na hora ou vota para pular a de outra pessoa |
| `/fila` | `/q` | Mostra a fila atual da chamada |
| `/help` | `/ajuda`, `/musica`, `/música` | Mostra a lista de comandos (resposta privada, só você vê) |

### Como pedir músicas

- **Link do YouTube**: toca ou entra na fila direto.
- **Nome da música**: o Maestro mostra resultados para você escolher qual adicionar.
- **Playlist do YouTube**: entram até **50 músicas**. Playlists privadas, vazias ou só com vídeos indisponíveis são recusadas.
- **Limites**: vídeos de até **3 horas** e fila de até **100 músicas**.

Links que não são do YouTube, transmissões ao vivo, vídeos privados, com restrição de idade, removidos ou indisponíveis são recusados com um aviso no chat.

### Como funciona o `/skip`

- Na música **que você pediu**, `/skip` pula na hora.
- Na música **de outra pessoa**, `/skip` registra o seu voto para pular. Cada pessoa vota uma vez e a música só é pulada quando metade das pessoas na call vota (arredondando para cima: com 3 pessoas na call, são 2 votos).

O Maestro sai sozinho do canal de voz depois de **5 minutos sem música**. Se o servidor reiniciar com uma chamada ativa, ele volta sozinho.

## Painel "Tocando agora"

Clique no **tile do Maestro** na chamada (ou no nome dele na lista de voz) para abrir ou fechar o painel lateral da música. No celular, toque em **Tocando agora**, no topo da chamada.

![Painel Tocando agora aberto sobre a chamada com Maestro, fila e controles](/ajuda/imagens/musica-painel.webp)

No painel você encontra:

- **Tocando agora**: título, artista, quem pediu a música e a barra de progresso.
- **Pular**: pula a sua música ou vira **Votar para pular · X/Y** nas músicas dos outros.
- **Próximas**: a fila de músicas. O painel mostra as 3 primeiras e o botão **Ver mais (N)** para ver o resto.
- **Remover** as músicas que você pediu e **arrastar** as suas para trocar a ordem entre elas. No celular, use os botões de subir e descer.
- **Mostrar vídeo no painel**: quando a música tem clipe, exibe o vídeo sincronizado. Também há **Ver vídeo** e **Tela cheia**.
- **Abaixar música quando alguém fala**: diminui o volume da música para **35%** enquanto outra pessoa fala e volta ao normal depois.

> Fechar o painel com **X** ou `Esc` não para a música. Ela continua tocando até acabar, ser pulada ou o Maestro sair da call.

## Onde o Maestro responde

As respostas públicas do Maestro aparecem no canal `#musica` do servidor. Se o `#musica` tiver sido apagado, elas saem no canal em que o comando foi digitado. A lista fixada de comandos fica no `#musica`.

## Ouvir também

Ao clicar na música de alguém — no cartão de perfil ou no card da atividade —, o menu **Ouvir também** oferece:

- **Ouvir no YouTube**, **Spotify**, **YouTube Music**, **Deezer** ou **Apple Music**.
- **Adicionar à fila do Maestro**: entra o primeiro resultado da busca. O botão só funciona se você estiver em uma call de servidor com o Maestro ativo; fora disso ele fica desabilitado, mostrando o motivo.

No aplicativo desktop, a exibição da música na sua atividade pode ser configurada em **Configurações → Atividade**. Veja mais em [Notificações e privacidade](/ajuda/conta/notificacoes-e-privacidade/).

> Ouvir música com o Maestro também rende conquistas: o badge **DJ** conta músicas que tocaram por 30 segundos com mais alguém ouvindo, e o **Barulhento** vem da mesa de áudio.
