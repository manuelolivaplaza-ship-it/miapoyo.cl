# Supabase y OpenCode Go en MiApoyo

Supabase Auth gestiona las cuentas y la sesión SSR de la plataforma privada (`/app`). Las migraciones crean y protegen con Row Level Security:
- `miapoyo_profiles`: perfil personal y preferencias unificadas del Radar automático de empleos.
- `miapoyo_applications`: seguimiento CRM de postulaciones (`guardada`, `postule`, `entrevista`, `oferta`, `descartada`), respaldo compacto de cada aviso y texto de presentación cacheado.
- `miapoyo_resumes`: currículum estructurado sincronizado por cuenta (la generación de PDF y Word corre en el navegador sin almacenamiento de archivos en el servidor).
- `miapoyo_chats`: historial privado de conversaciones y simulaciones de entrevista guardadas.

## Conectar un proyecto

1. Crea un proyecto de Supabase. Copia `.env.example` a `.env.local` y configura `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` con los valores del proyecto. En el despliegue, configura `MIAPOYO_AUTH_ORIGIN=https://miapoyo.cl`.
2. Vincula el repositorio al proyecto elegido con `npx supabase link --project-ref TU_REFERENCIA`. Revisa las migraciones con `npx supabase db push --dry-run` y aplícalas con `npx supabase db push`.
3. En Authentication, activa la confirmación por correo y configura las URL de retorno del entorno (`/auth/confirmar?seguir=/app` y subrutas `/app/*`). Copia `supabase/templates/confirmation.html` a la plantilla de confirmación del proyecto.
4. Añade `OPENCODE_API_KEY` (y opcionalmente `OPENCODE_BASE_URL=https://opencode.ai/zen/go/v1`) al entorno del servidor para habilitar el asistente, el analizador/importador de CV y el redactor de presentación breve. El modelo está fijado en el servidor (`deepseek-v4.1-flash`) y nunca se expone al navegador.

## Activar el acceso con Google

1. En Google Auth Platform, crea un cliente OAuth de tipo aplicación web para MiApoyo y registra la URL de callback del proveedor Google de Supabase (`https://TU-PROYECTO.supabase.co/auth/v1/callback`).
2. Habilita Google en los proveedores de Supabase Auth con tu Client ID y Client Secret.
3. En **Authentication -> URL Configuration** de Supabase, agrega `https://miapoyo.cl/auth/google?modo=registro` y `https://miapoyo.cl/auth/google?modo=ingresar` (o `http://localhost:3000` en local).
4. Configura `MIAPOYO_GOOGLE_AUTH_ENABLED=true` en el servidor y reinicia la aplicación. Ambas rutas terminan en `/app` después de completar el intercambio PKCE.
