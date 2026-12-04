# Configuracion de correo, push y alertas en MiApoyo.cl

Este documento describe la configuracion DNS y las variables de entorno necesarias para operar el sistema de alertas por correo, push web y WhatsApp Business en MiApoyo.cl.

## 1. Variables de entorno

### Correo transaccional y alertas (`lib/alerts/email.ts`)
- `EMAIL_PROVIDER`: proveedor de correo activo. Valor soportado actualmente: `resend`.
- `EMAIL_FROM`: remitente verificado (por defecto `MiApoyo <alertas@miapoyo.cl>`).
- `EMAIL_API_KEY`: clave API del proveedor de correo. Si no esta definida, se usa `RESEND_API_KEY` como respaldo.
- `ALERT_UNSUBSCRIBE_SECRET`: secreto HMAC para firmar enlaces de baja de un clic en los resumenes del cron (si falta, usa `CRON_SECRET`).
- `CRON_SECRET`: token Bearer requerido por `GET/POST /api/cron/alertas`.

Si `EMAIL_API_KEY` y `RESEND_API_KEY` estan vacias, el envio por correo queda desactivado sin romper la aplicacion (en desarrollo imprime la URL de confirmacion en consola).

### Notificaciones Push Web (`lib/alerts/push.ts`, `lib/alerts/push-server.ts`)
- `NEXT_PUBLIC_PUSH_ENABLED`: `"true"` para habilitar suscripciones push.
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`: clave publica VAPID para el navegador.
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`: credenciales VAPID en servidor (por ejemplo `mailto:contacto@miapoyo.cl`).

### WhatsApp Business API (`lib/alerts/whatsapp.ts`)
- `WHATSAPP_TOKEN`: token de acceso de Meta Graph API.
- `WHATSAPP_PHONE_ID`: ID del numero emisor en WhatsApp Business.
- `WHATSAPP_API_VERSION`: version de Graph API (opcional, por defecto `v21.0`).

El canal WhatsApp permanece desactivado mientras `WHATSAPP_TOKEN` o `WHATSAPP_PHONE_ID` no esten configurados. Incluye soporte para baja inmediata cuando la persona responde `SALIR`.

## 2. Registros DNS recomendados (SPF, DKIM, DMARC)

Para evitar que los correos de confirmacion y resumenes caigan en spam y cumplir los requisitos de Gmail y Yahoo para remitentes masivos:

### SPF
Agregar o incluir el dominio del proveedor de envio (ejemplo con Resend) en el registro TXT de la raiz o subdominio de envio (`alertas.miapoyo.cl`):

```text
v=spf1 include:amazonses.com ~all
```

(Verifica el `include:` exacto indicado en el panel de dominios de Resend para tu region.)

### DKIM
Publicar los 3 registros CNAME (o TXT) generados por el proveedor de correo en la zona DNS de `miapoyo.cl` para firmar criptograficamente cada mensaje con la clave del dominio.

### DMARC
Publicar el registro TXT en `_dmarc.miapoyo.cl`:

```text
v=DMARC1; p=quarantine; rua=mailto:dmarc@miapoyo.cl; pct=100; adkim=s; aspf=s
```

Una vez validada la entregabilidad durante 14 dias sin rechazos legitimos, subir la politica a `p=reject`.

## 3. Flujo de doble confirmacion y baja en un clic

1. `POST /api/alertas` crea la alerta en `miapoyo_email_alerts` con `confirmed_at = null`, limite de 3 alertas activas por usuario/correo y tokens aleatorios guardados solo como hash SHA-256.
2. `GET /api/alertas/confirmar?token=...` valida el hash de un solo uso, marca `confirmed_at` y limpia `verify_token_hash`.
3. Todos los correos incluyen las cabeceras `List-Unsubscribe` y `List-Unsubscribe-Post: List-Unsubscribe=One-Click`, ademas de un enlace directo a `GET/POST /api/alertas/baja` que da de baja la alerta sin requerir inicio de sesion.
4. `GET/POST /api/cron/alertas` respeta la frecuencia (`inmediata` 6 h, `diaria` 24 h, `semanal` 7 d), un maximo de 1 correo al dia por alerta y envia hasta 5 ofertas con compatibilidad >= 70.
