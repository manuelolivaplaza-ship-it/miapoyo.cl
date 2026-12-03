import Image from "next/image"
import { media, type MediaSlotConfig, type MediaSlotKey } from "@/content/media"
import { cn } from "@/lib/utils"
import { BackgroundVideo } from "./background-video"

interface MediaSlotProps {
  slot: MediaSlotKey
  /** El contenedor padre define el tamaño; el medio lo llena con object-cover. */
  className?: string
  /** Tamaños para next/image (responsive). */
  sizes?: string
  /** Imagen del primer pantallazo: carga prioritaria (LCP). */
  priority?: boolean
  /** Video: reproducción automática de fondo (sin controles nativos). */
  background?: boolean
}

// Espacio para una imagen o un video configurado en content/media.ts.
// Sin archivo, muestra un marcador honesto que dice qué va ahí (no se disfraza de final).
export function MediaSlot({ slot, className, sizes = "100vw", priority, background = true }: MediaSlotProps) {
  const item: MediaSlotConfig = media[slot]

  if (!item.src) {
    // En producción no se muestra el rótulo del marcador: queda una superficie neutra hasta que
    // se cargue el archivo. En desarrollo el rótulo dice qué va ahí (content/media.ts).
    if (process.env.NODE_ENV === "production") {
      return <div aria-hidden="true" className={cn("media-placeholder absolute inset-0", className)} />
    }
    return (
      <div
        className={cn(
          "media-placeholder absolute inset-0 flex items-end p-4 sm:p-6",
          className,
        )}
        role="img"
        aria-label={`Espacio reservado para ${item.kind === "video" ? "un video" : "una imagen"}`}
      >
        <p className="max-w-sm rounded-lg bg-background/70 px-3 py-2 text-[0.6875rem] leading-snug text-muted-foreground backdrop-blur">
          <span className="font-medium text-foreground">
            {item.kind === "video" ? "Video" : "Imagen"} · {slot}
          </span>
          <span className="block">{item.spec}</span>
        </p>
      </div>
    )
  }

  if (item.kind === "video") {
    const video = item as typeof item & { poster?: string | null; srcWebm?: string | null }
    if (background) {
      return (
        <div className={cn("absolute inset-0", className)}>
          {video.poster && (
            <Image src={video.poster} alt="" fill priority={priority} sizes={sizes} className="object-cover" />
          )}
          <BackgroundVideo src={item.src} srcWebm={video.srcWebm} poster={video.poster} />
        </div>
      )
    }
    return (
      <video
        className={cn("absolute inset-0 size-full object-cover", className)}
        controls
        preload="none"
        poster={video.poster ?? undefined}
        aria-label={item.alt || undefined}
      >
        {video.srcWebm && <source src={video.srcWebm} type="video/webm" />}
        <source src={item.src} type="video/mp4" />
      </video>
    )
  }

  return (
    <Image
      src={item.src}
      alt={item.alt}
      fill
      priority={priority}
      sizes={sizes}
      className={cn("object-cover", className)}
    />
  )
}
