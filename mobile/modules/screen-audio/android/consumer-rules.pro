# ScreenAudioBridge acha a permissão de captura da tela por reflexão (a biblioteca não a expõe).
-keepclassmembers class com.oney.WebRTCModule.WebRTCModule { *** getUserMediaImpl; }
-keepclassmembers class com.oney.WebRTCModule.GetUserMediaImpl { *** tracks; }
-keepclassmembers class com.oney.WebRTCModule.GetUserMediaImpl$TrackPrivate { *** videoCaptureController; }
