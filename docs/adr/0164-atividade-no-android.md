# 0164. Publicar o jogo e a música do celular, só com o app vivo e com o computador na frente

- Status: aceito
- Data: 2026-12-31

## Contexto

A issue #1034 pede que o celular também mostre o jogo e a música de quem usa. Até aqui o app Android só exibia a
atividade dos outros; quem publicava era o desktop ([ATIVIDADE.md](../ATIVIDADE.md)).

No Android um app não enxerga os outros. Saber o jogo aberto e a música tocando pede dois acessos especiais, que a
pessoa liga nas configurações do sistema, e os dois dão ao app mais do que ele precisa. As forças:

- **Privacidade:** o acesso é amplo, o uso tem de ser mínimo e dito com todas as letras.
- **Bateria:** nada de serviço permanente só para isto.
- **Dois aparelhos:** o servidor guardava uma atividade por conta, e o último a falar ganhava. O celular apagaria a do PC.

## Opções consideradas

**Jogo na tela**

1. **`UsageStatsManager`** ("Acesso ao uso"). É a API feita para isto. Escolhida.
2. **Serviço de acessibilidade.** Vê o app aberto na hora, mas também o conteúdo da tela. Descartada: poder demais, e a
   Play só o aceita para acessibilidade.
3. **`ActivityManager.getRunningTasks`.** Desde o Android 5 só devolve o próprio app.

**Música tocando**

1. **`MediaSessionManager`** com um `NotificationListenerService` declarado ("Acesso a notificações"). Funciona com
   todos os players e traz título, artista, álbum, posição e duração. Escolhida, com as travas abaixo.
2. **Broadcast do Spotify** (`com.spotify.music.metadatachanged`). Não pede acesso nenhum, mas só serve para o Spotify,
   e a pessoa precisa achar e ligar "Status de transmissão do dispositivo" dentro dele. Os outros players principais não
   têm um equivalente documentado.
3. **API web do Spotify.** Também só Spotify, exige login OAuth, consultas repetidas pelo servidor e guardar o token de
   cada pessoa.
4. **`AudioManager.getActivePlaybackConfigurations`.** Sem permissão, mas só diz que há som, não de quem nem o quê.

Não há caminho sem essa permissão que cubra os players principais. O 2 pode entrar depois como alternativa para quem
usa Spotify e não quer dar o acesso; hoje seriam dois caminhos para manter e uma explicação a mais na tela.

**Quando ler**

1. **Serviço em primeiro plano próprio.** Funcionaria com o app fechado, com notificação fixa e gasto o dia inteiro.
2. **Só com o app já vivo.** Na tela, ou em chamada (o serviço da chamada, [ADR 0030](0030-servico-em-primeiro-plano-da-chamada-no-app-mobile.md), já
   mantém o JavaScript rodando). Escolhida.

**Computador e celular ao mesmo tempo**

1. **O último que falou ganha** (o que havia): os dois se apagam, e fechar o jogo no celular limpava o do PC.
2. **Decidir no app:** o celular não sabe se o PC está ligado.
3. **Um lugar por tipo de aparelho no servidor**, que escolhe o que mostrar. Escolhida.

## Decisão

- Módulo nativo `mobile/modules/phone-activity` (Kotlin, módulo do Expo, como o `screen-audio`), sem dependência nova. A
  regra fica em TypeScript puro (`mobile/src/features/activity/lib/phone*.ts`).
- **Vem ligado, e a trava é o acesso do Android** (decisão do dono, 31/12/2026; a primeira versão vinha desligada). Um
  interruptor por tipo, em Configurações → Atividade. Sem "Acesso ao uso" ou "Acesso a notificações", nada é lido nem
  mostrado, e a conta só começa depois de responder ao convite. "Mostrar na hora o que for novo" também vem ligado. Quem desligou continua desligado: as escolhas ficam no
  aparelho, uma ficha por conta.
- **Um convite explica, uma vez por conta** (`PhoneActivityAnnouncement`), pelos anúncios que já existem
  ([ADR 0092](0092-anuncios-unicos-no-aparelho.md)): ligado sem acesso não faz nada, e a pessoa precisa saber. Vem antes dos
  outros e também para conta nova. Não aparece para quem desligou os dois. **Enquanto não for respondido** (qualquer botão, ou
  dispensado), a conta não lê nem mostra nada, mesmo com o acesso já liberado; se houver outra coisa na frente, espera a vez.
- **Outra conta no mesmo celular** também começa ligada, e o acesso que o Android já deu vale para ela, porque é do
  aparelho. Por isso o convite tem outro texto nesse caso ("Esta conta vai mostrar...") e vem antes de qualquer coisa
  aparecer. A resposta fica na ficha da conta, e não na lista de anúncios vistos, que é do aparelho (`ownSeen`): por ela, a
  segunda conta nunca seria avisada.
- **Só jogo:** o app precisa estar no catálogo ou ter a categoria "jogo" do Android. O resto é descartado no Kotlin e nem
  chega ao JavaScript. Quem declara a categoria é o autor do app, então há a lista para esconder um a um e a opção de
  deixar os novos escondidos.
- **Só player:** uma lista fechada de pacotes. A sessão de mídia de outro app nem é lida. O VLC, que o desktop aceita,
  fica de fora: no celular ele é usado para vídeo, e o título seria o nome do arquivo.
- **Nenhuma notificação é lida.** O serviço existe porque o Android o exige para liberar as sessões de mídia. O manifest
  recusa todos os tipos de notificação (`disabled_filter_types`, Android 12+) e pede para não ser ligado sozinho
  (`default_autobind_listenerservice`). Se o Android o ligar mesmo assim, ele chama `requestUnbind()` na hora. A leitura
  da mídia depende do acesso concedido, não do serviço ligado, e assim ele também não segura o processo do app.
- **Jogo:** uma leitura a cada 15 s, como no desktop. Sair por até 1 minuto (responder uma mensagem) não encerra o jogo.
  **Música:** por aviso do player, sem consulta repetida; pausada por 10 s, some.
- **Quem ganha:** por tipo, o computador. A exceção é um aplicativo no PC (VS Code) contra um jogo no celular: aparece o
  jogo, a mesma prioridade que o desktop já dá. Jogo no PC e música no celular aparecem juntos. Quando o último
  aparelho de um tipo desconecta, só o que era dele some (`internal/platform/websocket/activity_device.go`).
- Invisível, bloqueios e quem pode ver continuam no servidor e valem igual para os dois.

## Consequências

- **Com o app fechado ou em segundo plano fora de chamada, nada aparece.** Quem só ouve música com a Salinha fechada não é
  visto ouvindo. A tela diz isso.
- Sem capa: o protocolo não a leva, nem a do desktop. Os links de "Ouvir também" funcionam, porque saem do título e do
  artista.
- Para saber a categoria do app aberto, o manifest declara `<queries>` dos apps com ícone na tela inicial, sem
  `QUERY_ALL_PACKAGES`.
- **APK fora da loja:** do Android 13 em diante, o sistema pode tratar esses acessos como "configuração restrita" e só
  liberar depois de "Permitir configurações restritas" nos dados do app. A tela explica o caminho.
- Exige APK novo. Num servidor antigo o celular e o PC voltam a disputar o mesmo lugar.
- Jogo novo no catálogo do desktop que exista no celular pede uma linha em `phoneGames.ts` só se o nome do app for outro ou
  se ele não se declarar jogo.

### iOS

O app não existe para iOS. Se um dia existir, esta feature não vem junto: o iOS não deixa um app saber qual outro está
aberto nem ler a música de outro app (a exceção é a biblioteca do Apple Music, com permissão). O caminho lá seria ligar a
conta do Spotify pela API dele.

### Se o app for para a Google Play

O plano de loja precisa resolver, para esta feature:

- **Acesso ao uso e a notificações** são dados pessoais e sensíveis pela política de dados do usuário: pedem aviso em
  destaque dentro do app, antes de mandar a pessoa às configurações, e consentimento por ação dela. O convite e a tela
  explicam o que é lido, e a ação é liberar o acesso. O ponto fraco é a segunda conta num celular já liberado, que é
  avisada, mas começa a mostrar também se só dispensar o aviso. A versão da loja pode precisar vir desligada; conferir com a política do dia do envio.
- **Formulário de segurança dos dados:** declarar o jogo e a música como atividade no app, compartilhada com outros
  usuários, opcional e não guardada em banco. A política de privacidade precisa dizer o mesmo.
- **Visibilidade de apps:** a Play trata a lista de apps instalados como dado sensível. O `<queries>` restrito evita o
  formulário do `QUERY_ALL_PACKAGES`, mas o motivo precisa estar pronto para a revisão.
- O app não pode depender desses acessos: recusar tem de deixar todo o resto funcionando (já é assim).
- Fora desta feature: `REQUEST_INSTALL_PACKAGES` para o app se atualizar sozinho é proibido na Play.

Se a revisão recusar algum, o módulo sai do APK da loja sem mexer no resto: sem ele a tela não oferece os interruptores.

## Verificação

O APK de release compila (prebuild, Gradle e R8), e o manifest final traz a permissão, o `<queries>` e o serviço com os
filtros. As regras têm teste no Jest e no Go, com o Android por uma porta falsa.

**Ainda não visto num aparelho.** O ponto que mais precisa de prova: a documentação pede um serviço *habilitado* para ler as
sessões de mídia, e aqui ele fica habilitado, mas desligado. Se algum Android exigir o serviço ligado, a música não aparece,
e a saída é ligá-lo só durante a leitura (`requestRebind`), ainda com todos os tipos de notificação recusados.

## Fontes

- `UsageStatsManager`: https://developer.android.com/reference/android/app/usage/UsageStatsManager
- `MediaSessionManager.getActiveSessions`: https://developer.android.com/reference/android/media/session/MediaSessionManager
- `NotificationListenerService` (filtros e `requestUnbind`): https://developer.android.com/reference/android/service/notification/NotificationListenerService
- Visibilidade de pacotes: https://developer.android.com/training/package-visibility/declaring
- Configurações restritas: https://support.google.com/android/answer/12623953
- Broadcasts do Spotify: https://developer.spotify.com/documentation/android/tutorials/android-media-notifications
- Play, permissões e APIs sensíveis: https://support.google.com/googleplay/android-developer/answer/16558241
