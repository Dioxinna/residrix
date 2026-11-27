# Ficha de Google Play — Residrix

Todo lo que pide Play Console para publicar, listo para copiar. Los apartados
marcados **[decidir]** necesitan que alguien elija; el resto está resuelto.

---

## 1. Datos de la aplicación

| Campo | Valor |
|---|---|
| Nombre | Residrix |
| Paquete | `com.residrix.app` |
| Categoría | Productividad |
| Etiquetas | Gestión de propiedades, Comunidad, Empresa |
| Tipo | Aplicación (no juego) |
| Gratuita o de pago | Gratuita, con suscripción contratada fuera de la app |
| Correo de contacto | soporte@residrix.com |
| Sitio web | https://residrix.com |
| Política de privacidad | https://residrix.com/legal/privacidad |

---

## 2. Descripción breve

Máximo 80 caracteres. Es lo único que se lee en los resultados de búsqueda.

```
Incidencias, comunicados y documentos de tu comunidad, en el móvil.
```
<!-- 67 caracteres -->

### Alternativas

```
Tu comunidad de vecinos, sin cadenas de WhatsApp ni llamadas al portal.
```
<!-- 71 caracteres -->

```
Reporta averías a tu administrador de fincas y sigue cómo van.
```
<!-- 62 caracteres -->

---

## 3. Descripción completa

Máximo 4000 caracteres.

```
Residrix conecta a los vecinos de una comunidad de propietarios con su
administrador de fincas. Reportas una avería desde el móvil, con una foto, y
ves en qué estado está sin tener que llamar a nadie.

La usan las comunidades cuyo administrador trabaja con Residrix. Si tu
administrador aún no la utiliza, puedes recomendársela.


QUÉ PUEDES HACER

• Reportar una incidencia en un minuto
  Describes lo que pasa, adjuntas una foto si ayuda y eliges la categoría.
  Llega directamente al despacho que gestiona tu edificio.

• Seguir el estado de lo que has reportado
  Abierta, en curso, pendiente de ti o resuelta. Sin llamadas para preguntar
  cómo va lo de la gotera.

• Hablar con el administrador en el hilo de cada incidencia
  Los mensajes quedan junto al parte al que pertenecen, no perdidos en una
  conversación de WhatsApp con cuarenta vecinos.

• Leer los comunicados de tu comunidad
  Cortes de agua, juntas, obras, recordatorios de pago. Con aviso en el móvil
  cuando se publica algo.

• Consultar la documentación
  Actas, estatutos y lo que el administrador comparta con la comunidad,
  disponible cuando lo necesites.

• Decidir qué avisos recibes
  Cada tipo de notificación se activa o se desactiva por separado, en el móvil
  y en el correo.


CÓMO SE ENTRA

Con un código de invitación que te envía tu administrador de fincas por
correo. No hay registro abierto: solo accede quien pertenece a una comunidad
dada de alta, y cada persona ve únicamente la suya.


TAMBIÉN DESDE EL NAVEGADOR

Todo lo que hace la aplicación se puede hacer en residrix.com, con la misma
cuenta. Si prefieres el ordenador, o cambias de móvil, no pierdes nada.


PRIVACIDAD

Los datos de tu comunidad se almacenan en servidores de la Unión Europea, en
Fráncfort. Puedes eliminar tu cuenta desde Ajustes en cualquier momento, y se
borra de inmediato.

Política de privacidad: https://residrix.com/legal/privacidad
Condiciones de uso: https://residrix.com/legal/terminos
```

---

## 4. Recursos gráficos

| Recurso | Requisito | Estado |
|---|---|---|
| Icono | 512×512 PNG, sin transparencia | `docs/capturas/play/icono-512.png` |
| Gráfico destacado | 1024×500 PNG o JPG | `docs/capturas/play/grafico-destacado-1024x500.png` |
| Capturas de teléfono | 2 a 8, lado mayor ≤ 2× el menor | `docs/capturas/play/phone/` (7) |
| Capturas de tablet | Opcionales | Sin hacer |

Las capturas de teléfono son **de iPhone**, rellenadas a 1311×2622 para cumplir
la proporción. Funcionan, pero enseñan la barra de estado de iOS en una ficha
de Android. Conviene rehacerlas en un Android real en cuanto el APK de prueba
esté instalado.

El gráfico destacado se genera desde `docs/marca/grafico-destacado.html`, que
sí está versionado (las imágenes de `docs/capturas/` no lo están). Para
rehacerlo tras un cambio de marca:

```
cd docs/marca
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless \
  --window-size=1024,500 --force-device-scale-factor=1 --hide-scrollbars \
  --screenshot=../capturas/play/grafico-destacado-1024x500.png \
  grafico-destacado.html
```

Play recorta este banner en algunas superficies, así que el texto se mantiene
dentro del tercio izquierdo y las tarjetas no tocan los bordes.

---

## 5. Seguridad de los datos

Las respuestas salen del inventario de la política de privacidad. Ninguna
categoría se comparte con terceros con fines publicitarios.

**Preguntas generales**

| Pregunta | Respuesta |
|---|---|
| ¿Se recopilan o comparten datos? | Sí, se recopilan |
| ¿Van cifrados en tránsito? | Sí |
| ¿Se pueden eliminar? | Sí, desde Ajustes dentro de la app |
| ¿Cumple la política de familias? | No aplica, no va dirigida a menores |

**Datos recopilados**

| Categoría | Tipo | Obligatorio | Finalidad |
|---|---|---|---|
| Información personal | Nombre | Sí | Funcionamiento de la app |
| Información personal | Correo electrónico | Sí | Funcionamiento, gestión de la cuenta |
| Información personal | Teléfono | No | Funcionamiento |
| Información personal | Dirección (número de vivienda) | Sí | Funcionamiento |
| Fotos y vídeos | Fotos | No | Funcionamiento |
| Mensajes | Mensajes en la app | Sí | Funcionamiento |
| Archivos y documentos | Documentos | Sí | Funcionamiento |
| Identificadores | Identificador de dispositivo | Sí | Funcionamiento (notificaciones) |
| Actividad de la app | Interacciones | Sí | Funcionamiento, prevención de fraude |

Nada de esto se marca como «compartido»: los proveedores que intervienen son
encargados del tratamiento, no destinatarios independientes, y Play solo
considera «compartir» la cesión a terceros que actúan por su cuenta.

La dirección IP se usa para limitar intentos de registro y de borrado de
cuenta. Si el formulario pregunta por ello, va en **Actividad de la app →
prevención de fraude**, no en **Ubicación**: es una IP, no una geolocalización.

---

## 6. Clasificación del contenido

Cuestionario de la IARC. Categoría: **Utilidad, productividad, comunicación**.

| Pregunta | Respuesta |
|---|---|
| Violencia, sexo, lenguaje, drogas, apuestas | No a todo |
| ¿Los usuarios interactúan entre sí? | **Sí** — chat con el administrador |
| ¿Se comparte la ubicación con otros usuarios? | No |
| ¿Se comparte información personal con terceros? | No |
| ¿Contenido generado por usuarios? | **Sí** — incidencias y mensajes |
| ¿Hay moderación? | Sí: el administrador de fincas gestiona su comunidad |

Responder **sí** a la interacción entre usuarios es importante. Es cierto —hay
un chat— y ocultarlo es causa de retirada si Play lo detecta después.

Clasificación previsible: PEGI 3 / apta para todos los públicos.

---

## 7. Público objetivo

| Campo | Valor |
|---|---|
| Franja de edad | 18 y más |
| ¿Atrae a menores? | No |
| Anuncios | No contiene |

---

## 8. Pendiente antes de enviar

- [ ] Crear la aplicación en Play Console (cuenta de desarrollador, 25 $ una vez)
- [ ] Rehacer las capturas en Android
- [ ] Probar el APK en un dispositivo real: que arranque y que lleguen las push
- [ ] Decidir si el titular es Tamashii Corp o una persona física
- [ ] Subir el `.aab` (version code 2) o lanzar `eas submit --platform android`
