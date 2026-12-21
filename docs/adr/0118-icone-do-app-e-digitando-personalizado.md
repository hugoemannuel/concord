# 0118. Ícone do app no aparelho e "digitando" da conta, com o estilo posto pelo servidor

- Status: aceito
- Data: 2026-12-21

## Contexto

Duas personalizações que no Discord são pagas e aqui são grátis: trocar o ícone do app e
escolher a animação e a frase do "Fulano está digitando…".

Forças do "digitando": a frase pode ser texto livre, então precisa ser conferida no
servidor e não pode servir para se passar por outra pessoa; o evento é frequente (um a
cada 3 s por pessoa) e hoje não consulta o banco a cada vez; quem bloqueou a pessoa não
pode ver a frase; versões antigas do app continuam em uso.

Forças do ícone: cada sistema decide de onde tira o ícone que mostra, e nem tudo muda com
o app rodando; a escolha é do aparelho; o ícone antigo não pode piscar ao abrir.

## Opções consideradas

### Quem põe o estilo no evento de digitar
1. **O app manda o estilo no evento.** Sem estado no servidor, mas um cliente alterado
   manda qualquer texto e pula a validação.
2. **O app de quem vê busca o estilo da pessoa.** O evento não muda, mas cada pessoa que
   vê faz um pedido (N leitores por quem digita) e a frase chega atrasada.
3. **O servidor põe no evento o que está salvo**, guardado em memória. Uma consulta na
   primeira vez; trocar o estilo, bloquear ou desbloquear esquece a cópia.

### Onde guardar
1. Colunas em `users`: entram no `User`, que vai para muitas telas que não precisam disso.
2. **Tabela própria `typing_styles`** (uma linha só para quem escolheu algo).

### Ícone na tela inicial do Android
1. **`activity-alias` por variação**, ligado e desligado por `setComponentEnabledSetting`.
   É o jeito do sistema, mas o `getLaunchIntentForPackage` passa a devolver o nome do
   alias, e o notifee 7 (a notificação da chamada em andamento) faz `Class.forName` com
   esse nome. Alias não é classe: dá `ClassNotFoundException` e tocar na notificação da
   chamada deixa de abrir o app. Ainda exige um módulo nativo para a troca, e alguns
   lançadores fecham o app na hora, no meio de uma chamada.
2. **Deixar fora** até dar para testar num aparelho.

## Decisão

- **Digitando:** opção 3 com tabela própria. O domínio `internal/typingstyle` é dono do
  catálogo (animações e frases, por id), da regra do texto livre e da memória
  (`Live`: limite de contas, prazo de 10 min como rede de segurança). A memória traz
  também quem bloqueou a pessoa: esses recebem o evento comum. O app manda só a sala, como
  antes. Com mais de 1000 bloqueios a frase deixa de aparecer para todos, em vez de vazar
  para quem ficou fora da lista.
- O nome vem sempre antes, em negrito, posto pelo app, e a frase fica isolada (`<bdi>`),
  para um texto da direita para a esquerda não trocar a ordem. Com duas pessoas ou mais
  digitando vale o texto comum.
- As frases prontas moram só no servidor (o `GET` as devolve); o evento leva o texto
  pronto, então uma frase nova não depende de atualizar o app. As animações são desenhos do
  app: id desconhecido cai nos pontinhos.
- **Ícone:** as variações nascem de um script (`scripts/generate-app-icons`) que troca as
  cores e o fundo do `frontend/build/icon.svg`; o resultado fica versionado. No desktop a
  escolha fica num JSON da pasta de dados, lido antes da primeira janela, e vale na janela,
  na barra e na bandeja. No Linux o ícone é reenviado a cada vez que a janela aparece: no
  Wayland (KDE) o pedido feito com a janela escondida se perde. No navegador troca o
  favicon.
- **Android:** opção 2. O app mostra e permite escolher o "digitando"; o ícone da tela
  inicial fica fora.

## Consequências

- Não muda, e a tela diz: no Windows, o atalho fixado, o Menu Iniciar e o instalador (o
  ícone é o do atalho e do `.exe`); no Linux, as barras que usam o ícone do atalho
  instalado (GNOME e outras).
- A bandeja passa a desenhar o número de não lidas em cima do ícone (antes só na dica).
- Frase pronta retirada do catálogo volta à padrão para quem a usava.
- O time limpa a frase pela rota do painel; a tela do painel ainda não tem o botão.
- Para o Android ter o ícone, o caminho é trocar o `pressAction` da chamada para uma
  atividade explícita (`com.salinha.app.MainActivity`) e testar num aparelho.

## Fontes

- MDN, `<bdi>` (isolar texto de direção desconhecida): https://developer.mozilla.org/en-US/docs/Web/HTML/Element/bdi
- Electron, `BrowserWindow.setIcon` e `Tray.setImage`: https://www.electronjs.org/docs/latest/api/browser-window#winseticonicon-windows-linux
- Ícone no Wayland só com a janela na tela (`xdg-toplevel-icon`): https://github.com/JoaoPucci/ani-gui/pull/484
- Microsoft, ícone do grupo e do atalho fixado: https://learn.microsoft.com/en-us/windows/win32/properties/props-system-appusermodel-relaunchiconresource
- Android, `<activity-alias>`: https://developer.android.com/guide/topics/manifest/activity-alias-element
