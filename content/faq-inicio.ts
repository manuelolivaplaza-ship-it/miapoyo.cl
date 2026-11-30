import type { FaqItem } from "@/types"

// Preguntas frecuentes del inicio. Describen cómo funciona MiApoyo hoy; revisar cuando cambie el producto.
export const homeFaq: FaqItem[] = [
  {
    question: "¿MiApoyo cobra algo?",
    answer:
      "No. Ver sueldos y datos, analizar tu CV, usar el asistente y configurar alertas es gratis. Los cursos de ProgramBI que recomendamos tienen su propio precio, que ves en su sitio antes de inscribirte.",
  },
  {
    question: "¿MiApoyo postula a las ofertas por mí?",
    answer:
      "No. Las alertas te avisan de ofertas que calzan con tu perfil y tú postulas en el aviso original. El catálogo incluye avisos remotos de fuentes autorizadas.",
  },
  {
    question: "¿De dónde salen los sueldos y las cifras de desempleo?",
    answer:
      "De datos oficiales del INE: la Encuesta Suplementaria de Ingresos para los sueldos y la Encuesta Nacional de Empleo para el desempleo. Cada cifra muestra su fuente, su periodo y un enlace a la metodología, donde explicamos cómo la calculamos.",
  },
  {
    question: "¿Por qué el sueldo de un cargo es el de su grupo ocupacional?",
    answer:
      "Porque los datos públicos del INE traen la ocupación agrupada en diez grandes grupos. Cada ficha lo dice y muestra qué cargos comparten el mismo dato.",
  },
  {
    question: "¿Qué hacen con mi CV?",
    answer:
      "Lo procesamos solo si nos das tu consentimiento, para revisarlo contra el cargo que eliges. Se procesa en memoria y se descarta al terminar: no lo guardamos ni lo compartimos con empresas.",
  },
  {
    question: "¿Qué relación tiene MiApoyo con ProgramBI?",
    answer:
      "MiApoyo es una iniciativa de ProgramBI, un centro de formación en análisis de datos. Cuando un curso suyo se relaciona con un cargo o una habilidad, te dejamos el enlace. No es obligatorio tomarlo para usar MiApoyo.",
  },
]
