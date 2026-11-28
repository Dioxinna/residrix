# Notificaciones push — cómo funciona y qué falta

Escrito a raíz de una prueba en Android real: al responder un mensaje en una
incidencia no llegó ningún aviso. La causa no está en el código.

## La cadena completa

```
1. Alguien escribe un mensaje     → INSERT en incidence_messages
2. Database Webhook de Supabase   → POST /api/notifications/webhook
                                     (header Authorization: Bearer <SUPABASE_WEBHOOK_SECRET>)
3. handleNewMessage()             → resuelve destinatarios y llama a dispatch()
4. dispatch()                     → lee notification_preferences y device_tokens
5. sendExpoPush()                 → POST https://exp.host/--/api/v2/push/send
6. Expo                           → FCM (Android) / APNs (iOS) → el teléfono
```

Si falla cualquier eslabón no llega nada, y hasta ahora todos fallaban en
silencio.

## Estado de cada eslabón

| Eslabón | Estado |
|---|---|
| 1. INSERT en la tabla | Funciona (el mensaje se guarda y se ve) |
| 2. Webhook de Supabase | **Sin verificar** — hay que mirarlo en el dashboard |
| 2b. Endpoint en producción | Funciona: responde 401 sin token, luego existe y `SUPABASE_WEBHOOK_SECRET` está puesto |
| 3-4. Resolución y preferencias | Código correcto, sin probar de punta a punta |
| 5. Envío a Expo | Depende de que haya tokens en `device_tokens` |
| 6. Entrega en Android | **Roto: no hay FCM configurado** |

## Lo que bloquea Android

`expo-notifications` arrastra `com.google.firebase:firebase-messaging`. En una
build independiente (APK o AAB, no Expo Go) el cliente necesita un
`google-services.json` de un proyecto de Firebase. Ahora mismo:

- no existe el fichero en el repositorio,
- `app.json` no declara `android.googleServicesFile`.

Sin eso `Notifications.getExpoPushTokenAsync()` falla, no se guarda ninguna
fila en `device_tokens` y el paso 5 no tiene a quién enviar. El dispositivo
nunca estuvo registrado: no es que el aviso se perdiera por el camino.

### Pasos para desbloquearlo

Hacen falta la consola de Firebase y la cuenta de Expo, así que los tiene que
dar quien tenga acceso.

1. Crear un proyecto en [Firebase Console](https://console.firebase.google.com/).
2. Dentro, añadir una app Android con el paquete exacto `com.residrix.app`.
3. Descargar el `google-services.json` que genera y dejarlo en
   `apps/mobile/google-services.json`. Se puede versionar: solo lleva
   identificadores públicos.
4. Declararlo en `apps/mobile/app.json`:
   ```json
   "android": { "googleServicesFile": "./google-services.json" }
   ```
   Hasta que el fichero exista, añadir esta línea rompe el build, así que van
   juntos los pasos 3 y 4.
5. Generar la clave del servidor: Firebase Console → Configuración del
   proyecto → Cuentas de servicio → **Generar nueva clave privada**. Ese JSON
   es un secreto: no se versiona.
6. Subirlo a Expo: `eas credentials` → Android → production → Google Service
   Account → *Manage your Google Service Account Key for Push Notifications
   (FCM V1)* → subir el fichero.
7. Build nueva (`eas build -p android --profile preview`), instalar, y
   comprobar en **Ajustes → Notificaciones push** que la primera línea dice
   «Este dispositivo recibe avisos».

Los dos ficheros son distintos y hacen falta los dos: `google-services.json`
registra al cliente en FCM, la clave de servicio autoriza a Expo a enviar.

### Lo que ya está hecho

Activar FCM convierte a Google en encargado del tratamiento: por sus servidores
pasan el identificador del dispositivo y el título y el texto del aviso. Ya
están añadidos a la lista de encargados de `apps/web/src/lib/legal.ts`, y por
tanto a la página de privacidad, Google por FCM y Apple por APNs, los dos con
Cláusulas Contractuales Tipo y el EU-US Data Privacy Framework.

El cuerpo del aviso lleva los primeros 140 caracteres del mensaje. Si algún día
se prefiere que el contenido no salga del servidor, basta recortar `pushBody`
en `handleNewMessage()` a algo como «Tienes un mensaje nuevo en "<incidencia>"».

En iOS esto no aplica: APNs lo gestiona EAS con la cuenta de Apple. Queda
bloqueado por el alta en el Apple Developer Program.

## Los webhooks de Supabase

En Supabase gestionado no se pueden crear por migración (hace falta superusuario;
ver `packages/supabase/migrations/002_notification_webhooks.self-hosted.sql`).
Se crean a mano en **Dashboard → Database → Webhooks**, tres en total:

| Tabla | Eventos |
|---|---|
| `incidences` | INSERT, UPDATE |
| `incidence_messages` | INSERT |
| `announcements` | INSERT |

Los tres apuntan a `https://residrix.com/api/notifications/webhook`, método
POST, con la cabecera `Authorization: Bearer <SUPABASE_WEBHOOK_SECRET>` (el
mismo valor que la variable en Vercel).

Prueba rápida de si existen: responder a una incidencia desde el panel web y
mirar si llega el **correo**. El correo y la push salen del mismo `dispatch()`,
así que:

- llega el correo pero no la push → el webhook está bien, el problema es FCM;
- no llega ninguna de las dos → falta el webhook.

## Qué se ha cambiado en el código

- `apps/mobile/lib/push.ts` devuelve el motivo del fallo en lugar de `null`, y
  lo guarda para poder consultarlo después.
- **Ajustes → Notificaciones push** muestra si el dispositivo está registrado,
  con el motivo y un botón de reintentar. Antes los interruptores parecían
  activos aunque no llegara nada.
- El canal de Android ya se creaba antes de pedir el token, que es lo que exige
  Android 13+ para que salga el diálogo de permiso. Queda documentado en el
  propio fichero para que nadie lo reordene.
