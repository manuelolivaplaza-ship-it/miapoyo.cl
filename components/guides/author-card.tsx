import Link from "next/link"
import type { Author } from "@/content/autores"

/** Tarjeta de autor o revisor. Solo se usa con personas reales de content/autores.ts. */
export function AuthorCard({ author, label }: { author: Author; label?: string }) {
  return (
    <div className="rounded-lg border p-4">
      {label && <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>}
      <p className="mt-1 font-medium">
        <Link href={`/autores/${author.slug}`} className="underline underline-offset-4 hover:no-underline">
          {author.name}
        </Link>
      </p>
      <p className="text-sm text-muted-foreground">
        {author.jobTitle}, {author.worksFor}
      </p>
      <p className="mt-2 text-sm">{author.bio}</p>
    </div>
  )
}
