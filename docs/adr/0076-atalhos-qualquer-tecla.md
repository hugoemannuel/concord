# 0076. Atalhos com qualquer tecla: um modelo só, e o global híbrido (hotkey do sistema + hook)

- Status: aceito
- Data: 2026-11-27
- Issue: #633 ("colocar nos atalhos botões como Delete, Pg Up e Pg Down para
  mutar/desmutar"), com o pedido de valer para todos os atalhos do app e o do overlay.

## Contexto

Havia três sistemas de atalho, cada um com a sua captura e a sua regra:

1. **Atalhos do app** (`settings/lib/keybinds.ts`): por `KeyboardEvent.key`; tecla
   sozinha só F1–F24; Shift sozinho só com navegação; o resto exigia Ctrl/Alt. É o
   que barrava Delete, Page Up e Page Down sozinhos. Mute/ensurdecer "fora do app"
   iam para o `globalShortcut` do Electron.
2. **Atalho do overlay** (`overlay/lib/overlayShortcut.ts`): por `KeyboardEvent.code`;
   exigia modificador; Esc reservado.
3. **Mesa de áudio** (`call/hooks/useSoundboardHotkeys.ts`): por `e.key`; só F1–F12
   sozinhas ou com Alt/Ctrl; Backspace/Delete limpavam o atalho.

Forças: qualquer tecla tem que valer, sozinha ou combinada; o que está salvo hoje não
pode mudar de significado; o público é brasileiro (ABNT2), então `Ctrl+/` e `Ctrl+,`
têm de seguir valendo, Shift+número tem de ser gravável, AltGr não pode virar
Ctrl+Alt e o teclado numérico não é a fileira de números; e, com o app em segundo
plano, **uma tecla sozinha não pode ser tirada dos outros programas e jogos**.

## Opções consideradas (atalho global)

1. **Só hotkey do sistema** (`globalShortcut` = `RegisterHotKey` no Windows):
   funciona sem permissão no Mac e com janela elevada, mas o sistema entrega a tecla
   só para quem registrou. Delete, Page Down ou uma letra registrados assim deixam de
   funcionar em todos os outros programas. Também não representa Pause, Menu nem Ç.
2. **Só hook de teclado** (`uiohook-napi`, já usado para o mouse; no Windows um hook
   de baixo nível): vê as teclas sem consumi-las e representa qualquer tecla física.
   Mas no Mac pede a permissão de Acessibilidade, no Linux é X11, repete o keydown com
   a tecla segurada e é o caminho com mais limites em janela elevada. Trocar o que
   já funciona (Ctrl+Shift+M) por ele seria regressão sem ganho.
3. **Híbrido** (escolhida): combinação com Ctrl, Alt ou Super cuja tecla o accelerator
   representa continua no `globalShortcut` (zero regressão; consumir Ctrl+Shift+M é
   o esperado); tecla sozinha, só com Shift, ou tecla que o accelerator não
   representa vai para o hook, que não engole a tecla (como o Discord se comporta).

## Decisão

**Modelo único** em `renderer/src/shared/lib/hotkeys/` (sem DOM; o main importa):
um atalho é `[Ctrl][+Alt][+Shift][+Super]+tecla`, salvo como string no estilo
accelerator, com os nomes do Electron (`PageDown`, `num1`, `/`, `Plus`). Esc nunca é
tecla de atalho (cancela a gravação e sai da edição do overlay). Botões esquerdo e
direito do mouse continuam fora; meio e laterais seguem nos atalhos do app.

**Regra `key` × `code`** (`captureHotkey.ts`):

- pela **posição** (`code`): letras, fileira de números, F1–F24, navegação/edição
  (Delete, Page Up…), setas, Espaço/Enter/Tab/Backspace, teclado numérico, travas,
  Print Screen, Pause, Menu e mídia. Assim Shift+1 grava `Shift+1` (não `!`), o Option
  do Mac não troca a letra e `num1` ≠ `1`;
- pelo **caractere** (`key`): pontuação e o resto, para seguir o desenho da tecla
  (`Ctrl+/` no US é a tecla `Slash` e no ABNT2 a `IntlRo`; as duas gravam `Ctrl+/`). O
  ç do ABNT2 vira `Ç`. Tecla morta (acento) não vira atalho. Caractere que não serve
  (Option do Mac) cai no caractere da tecla americana na mesma posição;
- **AltGr** (`getModifierState('AltGraph')`, ignorado no Mac): se escreveu um
  caractere diferente do da tecla (AltGr+Q no ABNT2 = `/`), Ctrl e Alt saem e vale o
  caractere; se não escreveu nada diferente (setas, F, letra sem símbolo), vale como
  Ctrl+Alt, como o Windows trata. Ctrl+Alt de verdade continua Ctrl+Alt;
- **Super/Win**: fora do Mac é `Super`; no Mac o Cmd conta como Ctrl (CommandOrControl).
- **Numérico na hora de comparar** (`hotkeyCandidates`): a gravação distingue `num1` de
  `1`, mas a tecla do numérico com Num Lock também casa com o atalho do caractere
  quando o dela não tem ação (`Ctrl+numdiv` → `Ctrl+/`, `Ctrl+numadd` → `Ctrl+Plus`).
  É o significado que os atalhos salvos antes tinham (eram lidos pelo caractere).

**Janela focada** (D2): atalho sem Ctrl/Alt/Super numa tecla que escreve ou edita
texto não dispara com o foco num campo editável; a tecla faz o trabalho dela. Vale
também para o disparo que vem do main (hook) quando a janela está na frente. A mesa de
áudio continua não disparando em campo editável nenhum (regra que já tinha).

**Global** (`main/keybinds/`): `globalPlan.ts` divide (híbrido); `hookMatcher.ts`
ignora a auto-repetição (só o primeiro keydown até o keyup) e exige os modificadores
exatos; `hookKeys.ts` traduz tecla → keycodes do libuiohook (numpad com e sem Num
Lock). O hook só liga quando há tecla ou botão para ele, os ouvintes só entram depois
de ele ligar, os pedidos são aplicados um por vez, e tudo para ao sair. Gravando um
atalho em qualquer tela (Configurações, mesa de áudio, overlay) o main solta os
globais e o disparo vindo dele é ignorado. A resposta por ação virou `ok | taken | unsupported`, e a tela mostra
o aviso certo para cada um.

**Overlay**: qualquer tecla ou combinação que o accelerator representa (continua no
`globalShortcut`, só com o jogo na frente — ali consumir a tecla é o esperado). Padrão
Shift+Tab. Tecla de digitar sem Ctrl/Alt ganha um aviso de uma linha.

**Compatibilidade**: todo valor salvo pelos gravadores antigos é canônico no modelo
novo (testado nos três sistemas). A mesa gravava pelo `e.key`; `legacyHotkey.ts` lê
esse formato (`Alt+ArrowUp` → `Alt+Up`, `Ctrl+Shift+!` → `Ctrl+Shift+1`) na hora de
comparar e de mostrar, sem migrar o que está salvo. Padrões de fábrica não mudaram.

## Fora do escopo

- Modificador sozinho como atalho (ex.: Ctrl direito) e acordes de duas ou mais teclas
  que não são modificador.
- Fundir os três stores e as três telas: só a regra é uma só.
- Aviso de conflito entre sistemas (app × overlay × sons). Dentro do app continua
  avisando; entre sistemas fica como pendência.

## Consequências e limites conhecidos

- Hook no **Linux** é X11; no Wayland ele (e o `globalShortcut`) pode não receber nada
  sem dar erro, então o aviso não aparece. No **Mac** o hook pede Acessibilidade: sem
  ela o `start` falha e a tela mostra "não foi possível ativar fora do app".
- **Windows com janela elevada** (jogo rodando como administrador): o hook de baixo
  nível pode não ver as teclas dessa janela; o `globalShortcut` das combinações segue
  como antes. Não verificado aqui.
- **Pontuação sozinha (ou só com Shift) fora do app**: o hook só conhece a que fica no
  mesmo lugar no US e no ABNT2 (`- _ = + , < . >`) e o Ç. A que muda de lugar
  (`/ ; [ ] ' \` …) dispararia na tecla errada, então fica `unsupported` e a tela
  avisa. Com Ctrl/Alt vai pelo `globalShortcut`, que usa o layout do sistema. Saída
  futura: o renderer resolver caractere → posição com `navigator.keyboard.getLayoutMap()`.
- No Windows o libuiohook chega ao keycode pelo VK (que segue o layout), e a janela
  grava a letra pela posição: em layouts que não são QWERTY (AZERTY, Dvorak) letra
  sozinha fora do app pode não bater. Para o público (ABNT2 e US) os dois coincidem.
- `num5` sem Num Lock chega como `VC_CLEAR` (incluído). `Ctrl+Pause` no Windows vira
  VK_CANCEL e o hook não a reconhece: não dispara fora do app.
- Se um keyup se perde (Win+L, Ctrl+Alt+Del), o próximo toque daquela tecla é
  ignorado; o estado zera quando o hook reinicia.
- "Em uso por outro programa" é o texto de sempre para o `globalShortcut` que não
  registrou; ele também falha por permissão (mídia no Mac) ou no Wayland. Pendência de
  texto.
- Print Screen: no Windows o navegador às vezes não entrega o keydown dela à janela.
- Com o hook dono da ação e a janela na frente, a janela só segura a tecla (não roda
  de novo): quem dispara é o main.

## Fontes

- Electron, accelerators e teclas disponíveis: https://www.electronjs.org/docs/latest/tutorial/keyboard-shortcuts
- Electron, `globalShortcut` (registro falha em silêncio se outro programa tem; Wayland
  pelo portal; mídia no Mac pede Acessibilidade): https://www.electronjs.org/docs/latest/api/global-shortcut
- Win32 `RegisterHotKey`: https://learn.microsoft.com/windows/win32/api/winuser/nf-winuser-registerhotkey
- Win32 `LowLevelKeyboardProc` (hook de baixo nível, timeout, laço de mensagens):
  https://learn.microsoft.com/windows/win32/winmsg/lowlevelkeyboardproc
- libuiohook (keycodes `VC_*`, X11/Windows/macOS): https://github.com/kwhat/libuiohook
- uiohook-napi: https://github.com/SnosMe/uiohook-napi
- W3C UI Events, `code` e `key`: https://www.w3.org/TR/uievents-code/ e
  https://www.w3.org/TR/uievents-key/
- Discussão hotkey × hook para atalhos globais: https://www.codeproject.com/Articles/1273010/Global-Hotkeys-within-Desktop-Applications
