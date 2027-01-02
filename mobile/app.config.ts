import { existsSync } from 'node:fs'
import type { ExpoConfig } from 'expo/config'
import { appVersion } from './plugins/appVersion'
import { withCallForegroundService } from './plugins/withCallForegroundService'
import { withProguardRules } from './plugins/withProguardRules'

// google-services.json (Firebase) é segredo do dono: vem de GOOGLE_SERVICES_JSON no build e fica fora do git.
// Sem ele o APK compila igual, só que sem push (docs/PUSH.md).
const googleServices = process.env.GOOGLE_SERVICES_JSON

const WEB_APP_HOST = 'app-salinha.bhrx.com.br'
// As rotas do app web que o aplicativo sabe abrir (src/features/links/lib/incomingLink.ts).
const LINK_PATHS = ['/convite/', '/visitante/', '/bots/', '/aviso/', '/autorizar', '/verify-email', '/reset-password']

// O package id e o keystore ficam fixos: trocar depois quebra as atualizações
// do APK instalado e as credenciais do FCM (ADR 0021).
const config: ExpoConfig = {
  name: 'Salinha',
  slug: 'salinha',
  scheme: 'salinha',
  // Muda a cada build (plugins/appVersion.js): é ela que separa as versões nos painéis do time.
  version: appVersion(process.env.SALINHA_VERSION_CODE),
  orientation: 'portrait',
  // O tema é escolhido no app (ADR 0134); "seguir o sistema" precisa ler o modo do aparelho.
  userInterfaceStyle: 'automatic',
  // A hora do build diz qual versão da Salinha este APK é (src/features/changelog/lib/releaseGate.ts).
  extra: { builtAt: new Date().toISOString() },
  icon: './assets/icon.png',
  android: {
    package: 'com.salinha.app',
    // Sobe a cada build (scripts/mobile-build.mjs): o app compara com o android.json da release (ADR 0084).
    versionCode: Number(process.env.SALINHA_VERSION_CODE) || 1,
    adaptiveIcon: {
      backgroundColor: '#3a17a8',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png'
    },
    predictiveBackGestureEnabled: false,
    // App Links: o Android só abre o app direto depois de conferir https://<host>/.well-known/assetlinks.json
    // (o pacote e a impressão SHA-256 do keystore de release). Sem o arquivo no ar, o link segue no navegador.
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        category: ['BROWSABLE', 'DEFAULT'],
        data: LINK_PATHS.map((pathPrefix) => ({ scheme: 'https', host: WEB_APP_HOST, pathPrefix }))
      }
    ],
    // Só áudio nesta fatia (ADR 0023): sem câmera nem captura de tela.
    permissions: [
      'android.permission.RECORD_AUDIO',
      'android.permission.MODIFY_AUDIO_SETTINGS',
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_MICROPHONE',
      'android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION',
      // Android 13+: sem ela o sistema nunca pergunta nem entrega notificação (mensagens e chamadas com o app fechado).
      'android.permission.POST_NOTIFICATIONS',
      // Abrir o instalador do Android com o APK novo da Salinha (ADR 0084).
      'android.permission.REQUEST_INSTALL_PACKAGES'
    ],
    ...(googleServices && existsSync(googleServices) ? { googleServicesFile: googleServices } : {})
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-notifications',
    '@livekit/react-native-expo-plugin',
    '@config-plugins/react-native-webrtc',
    'expo-status-bar',
    ['expo-image-picker', { cameraPermission: 'A Salinha usa a câmera para você tirar fotos e gravar vídeos e enviar no chat.', microphonePermission: 'A Salinha usa o microfone para você falar nas chamadas e gravar vídeos.' }],
    ['expo-splash-screen', { image: './assets/splash-icon.png', backgroundColor: '#121214', imageWidth: 200 }]
  ],
  experiments: { typedRoutes: true }
}

// O R8 do build de release precisa de uma regra para o LiveKit (plugins/withProguardRules.ts) e a chamada, do
// serviço em primeiro plano com os tipos microfone, câmera e reprodução (plugins/withCallForegroundService.js, ADR 0030).
export default withCallForegroundService(withProguardRules(config))
