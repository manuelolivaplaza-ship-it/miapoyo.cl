# Supabase en MiApoyo

Supabase Auth gestiona las cuentas. Las migraciones crean el perfil y el historial privado de cada usuario. El asistente guarda un chat cuando el usuario elige «Guardar conversación». A partir de ahí, agrega los intercambios completos de ese chat. El panel permite exportar los datos de la cuenta y eliminarla.

## Conectar un proyecto

1. Crea un proyecto de Supabase. Copia `.env.example` a `.env.local` y configura `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` con los valores del proyecto. En el despliegue, configura `MIAPOYO_AUTH_ORIGIN=https://miapoyo.cl`. Cada entorno debe usar su propio origen y sus credenciales.
2. Vincula el repositorio al proyecto elegido con `npx supabase link --project-ref TU_REFERENCIA`. Revisa las migraciones con `npx supabase db push --dry-run` y aplícalas con `npx supabase db push`. La segunda migración instala Supabase Cron y programa la eliminación diaria de conversaciones con 12 meses sin cambios.
3. En Authentication, activa la confirmación por correo y configura el sitio y las dos URL de retorno del entorno, `/auth/confirmar?seguir=asistente` y `/auth/confirmar?seguir=panel`. Copia `supabase/templates/confirmation.html` a la plantilla de confirmación del proyecto. Para enviar correos a usuarios reales, configura tu proveedor SMTP.
4. Añade `ANTHROPIC_API_KEY` al entorno del servidor para generar respuestas. Reinicia el proceso local o vuelve a desplegar para cargar las variables. El inicio de sesión y el historial usan la clave publicable y la sesión del usuario.

[Clientes Supabase para SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client) · [Migraciones y CLI](https://supabase.com/docs/reference/cli/introduction#supabase-db-push) · [Plantillas de correo](https://supabase.com/docs/guides/auth/auth-email-templates) · [Supabase Cron](https://supabase.com/docs/guides/cron)

## Activar el acceso con Google

1. En Google Auth Platform, crea un cliente OAuth de tipo aplicación web para MiApoyo. Agrega el origen de la aplicación y registra la URL de callback que aparece en el proveedor Google de Supabase, por ejemplo `https://TU-PROYECTO.supabase.co/auth/v1/callback`.
2. Habilita Google en los proveedores de Supabase Auth e ingresa allí el Client ID y el Client Secret de Google.
3. En **Authentication → URL Configuration** de Supabase, agrega `https://miapoyo.cl/auth/google?modo=registro` y `https://miapoyo.cl/auth/google?modo=ingresar`. Para pruebas con el sitio local usa `http://localhost:3000` en ambos retornos, si el proyecto de Supabase corresponde a ese entorno.
4. Configura `MIAPOYO_GOOGLE_AUTH_ENABLED=true` en el servidor de MiApoyo y vuelve a levantar o desplegar la aplicación. Prueba desde `/registro` con una cuenta de prueba y luego desde `/ingresar` con la misma cuenta. Ambas rutas terminan en `/panel` después de completar el intercambio de código PKCE.

El botón queda deshabilitado hasta activar la variable y configurar las credenciales de Supabase en MiApoyo. El Client Secret de Google se configura solo en el proveedor de Supabase. Los retornos del correo siguen usando `/auth/confirmar`.

[Configurar Google en Supabase](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) · [Configurar URL de retorno](https://supabase.com/docs/guides/auth/redirect-urls)

## Probar en local

Con Docker en ejecución, `npx supabase start` levanta el proyecto local y aplica las migraciones. Usa la URL y la clave publicable que muestra `npx supabase status`. La bandeja de correo local aparece en esa misma salida.

1. Crea una cuenta, confirma el correo y envía un mensaje desde `/asistente`.
2. Abre el historial antes de guardar y verifica que esté vacío. Después, guarda el chat, recarga y ábrelo desde «Historial» o desde «Chats guardados» en tu panel.
3. Abre una segunda sesión con otra cuenta en un navegador aislado. El historial y un enlace directo a la conversación de la primera cuenta deben quedar privados.
4. Prueba la exportación, el cierre de sesión y la eliminación en una cuenta de prueba. Revisa que sus chats desaparezcan al eliminarla.

El perfil de cuenta se sincroniza. El CV cifrado, el seguimiento de postulaciones y las alertas de empleo conservan su almacenamiento local. El registro de prueba anterior del navegador queda fuera del nuevo inicio de sesión. Los chats anteriores que nunca se guardaron no tienen una copia para migrar.
