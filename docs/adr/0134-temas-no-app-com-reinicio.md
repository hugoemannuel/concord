# 0134. Temas no app Android: as cores são lidas na abertura e trocar reinicia o app

- Status: proposto
- Data: 2026-12-24

## Contexto

O desktop tem temas prontos, temas da conta e o fundo que cada servidor escolhe (ADR 0040, 0041, 0043 e 0050). Lá
tudo é variável de CSS e muda na hora. No app, as cores são constantes de `shared/theme/tokens` usadas em estilos
montados na importação de cerca de 400 arquivos.

## Opções consideradas

1. **Tema por contexto do React**: cada componente cria os estilos com as cores do momento. Troca na hora, mas
   reescreve os 400 arquivos e refaz estilos a cada tela. Descartada.
2. **Cores que o Android resolve sozinho** (`PlatformColor`): só atendem claro e escuro, sem os temas da conta.
   Descartada.
3. **Ler o tema salvo antes de os estilos existirem e reiniciar o app ao trocar.** Escolhida.

## Decisão

- `shared/theme/savedTheme.ts` lê do `expo-secure-store`, de forma síncrona, as cores já resolvidas. Os tokens são o
  Escuro com elas por cima. Sem nada salvo, ou com lixo, vale o Escuro.
- `features/appearance` calcula as cores (temas prontos conferidos por teste com o `theme.css`; temas da conta pelo
  mesmo gerador de paleta do desktop, com fundos opacos), grava e chama o `reloadAppAsync` do `expo`.
- Em chamada a troca fica bloqueada: reiniciar derrubaria a ligação.
- "Seguir o sistema" vale na abertura. Por isso o `userInterfaceStyle` passou a ser `automatic`.
- O véu neutro (`veil`) é branco nos temas escuros e preto nos claros.
- O **fundo do servidor** não troca as cores do texto: a arte fica atrás dos canais e do chat, coberta por um véu
  calculado para o texto da pessoa continuar com contraste AA.

## Consequências

- Componente novo usa os tokens e `veil`, nunca `rgba(255,255,255,…)` solto. Tela que é escura em qualquer tema
  (mídia em tela cheia, contas) usa `darkColors` ou `night`.
- Precisa de APK novo: o `userInterfaceStyle` é nativo.

## Atualização (2026-12-28): o tema próprio inteiro

O editor do app passou a ter tudo que o do desktop tem (degradê, brilho, vidro, efeito animado, imagem de fundo, cantos,
densidade e fonte), e o app passou a desenhar. O que é diferente do desktop, e por quê:

- O que o tema tem além das cores vai numa segunda chave do `expo-secure-store` (`salinha.theme.extras`): cada valor deve
  ficar abaixo de 2 KB. Cantos e densidade mudam os tokens `radius` e `spacing`; o alvo de toque (`MIN_TOUCH`) não muda.
- A arte (imagem, brilho, efeito) fica atrás da lista de canais, das mensagens diretas e do chat (`ThemePanel`), com o
  painel translúcido que o gerador de paleta calcula. As outras telas e as folhas são opacas, como as Configurações do
  desktop. Com fundo de servidor, vale o do servidor.
- O vidro é só transparência: desfocar o que está atrás de uma tela inteira a cada quadro pesa demais no celular.
- **Fonte da interface**: o React Native não tem fonte padrão em JS. `appearance/lib/interfaceFont` troca os getters `Text`
  e `TextInput` do pacote `react-native` antes da primeira tela. Só acontece com um tema que escolheu fonte; a alternativa
  era trocar o import de texto em cerca de 400 arquivos. Se uma versão do React Native deixar de exportar por getters, o
  teste do módulo acusa e o app abre com a letra do aparelho.
- O editor mostra a prévia num pedaço do app, e não no app inteiro: as cores só trocam ao reiniciar.
