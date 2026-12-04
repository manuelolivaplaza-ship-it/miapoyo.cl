import "server-only"

export interface EmployerVerificationEmailInput {
  email: string
  company: string
  title: string
  verifyUrl: string
}

export interface EmployerVerificationEmailResult {
  sent: boolean
  previewUrl?: string
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
}

/**
 * Envía el enlace de verificación de un solo uso al empleador mediante Resend.
 * En desarrollo sin RESEND_API_KEY, registra el enlace en consola y devuelve previewUrl.
 */
export async function sendEmployerVerificationEmail(
  input: EmployerVerificationEmailInput,
): Promise<EmployerVerificationEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  const from = process.env.RESEND_FROM_EMAIL?.trim() || "MiApoyo <noreply@miapoyo.cl>"

  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `[miapoyo][verification-email] Sin RESEND_API_KEY. Enlace de verificación para ${input.email} (${input.company} - ${input.title}): ${input.verifyUrl}`,
      )
      return { sent: false, previewUrl: input.verifyUrl }
    }
    console.warn("[miapoyo][verification-email] RESEND_API_KEY no configurada en producción; no se pudo enviar el correo.")
    return { sent: false }
  }

  const safeCompany = escapeHtml(input.company)
  const safeTitle = escapeHtml(input.title)
  const safeUrl = escapeHtml(input.verifyUrl)

  const html = `
    <div style="font-family: system-ui, -apple-system, sans-serif; color: #121210; max-width: 560px; margin: 0 auto; padding: 24px;">
      <h1 style="font-size: 20px; margin: 0 0 12px;">Confirma tu publicación en MiApoyo.cl</h1>
      <p style="font-size: 14px; line-height: 1.6; color: #3f3f46; margin: 0 0 16px;">
        Recibimos el aviso <strong>${safeTitle}</strong> en nombre de <strong>${safeCompany}</strong>.
      </p>
      <p style="font-size: 14px; line-height: 1.6; color: #3f3f46; margin: 0 0 20px;">
        Para enviar tu vacante a revisión de moderación, confirma este correo haciendo clic en el siguiente botón (enlace válido por 24 horas):
      </p>
      <p style="margin: 0 0 24px;">
        <a href="${safeUrl}" style="display: inline-block; background: #121210; color: #ffffff; text-decoration: none; padding: 12px 22px; border-radius: 9999px; font-size: 14px; font-weight: 600;">
          Confirmar correo y enviar a moderación
        </a>
      </p>
      <p style="font-size: 12px; line-height: 1.5; color: #71717a; margin: 0;">
        Si no solicitaste publicar este aviso en MiApoyo.cl, puedes ignorar este mensaje.
      </p>
    </div>
  `.trim()

  const text = [
    `Confirma tu publicación en MiApoyo.cl`,
    ``,
    `Recibimos el aviso "${input.title}" en nombre de ${input.company}.`,
    `Para enviarlo a revisión de moderación, abre este enlace (válido por 24 horas):`,
    input.verifyUrl,
    ``,
    `Si no solicitaste publicar este aviso, ignora este mensaje.`,
  ].join("\n")

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.email],
        subject: `Confirma tu aviso de empleo: ${input.title}`,
        html,
        text,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    })

    if (!res.ok) {
      const detail = await res.text().catch(() => "")
      console.error(`[miapoyo][verification-email] Error Resend (${res.status}): ${detail.slice(0, 200)}`)
      return { sent: false }
    }

    return { sent: true }
  } catch (err) {
    console.error("[miapoyo][verification-email] Fallo de red al enviar correo:", err)
    return { sent: false }
  }
}
