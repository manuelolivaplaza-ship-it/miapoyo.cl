import { getCourse } from "@/data/programbi/cursos"
import { programbiUrl } from "@/lib/programbi"
import { cn } from "@/lib/utils"
import type { CourseId } from "@/types"

interface CourseLinkProps {
  courseId: CourseId
  /** Sección de MiApoyo; va a utm_campaign y al evento click_programbi. */
  section: string
  className?: string
  children?: React.ReactNode
}

// Enlace a un curso real de ProgramBI con UTM y evento de GA4 (vía data-track).
export function CourseLink({ courseId, section, className, children }: CourseLinkProps) {
  const course = getCourse(courseId)
  return (
    <a
      href={programbiUrl(section, course.path, course.id)}
      target="_blank"
      rel="noopener sponsored"
      data-track="click_programbi"
      data-section={section}
      data-course={course.id}
      className={cn("underline underline-offset-4 hover:no-underline", className)}
    >
      {children ?? `${course.title} en ProgramBI`}
      <span className="sr-only"> (abre en una pestaña nueva)</span>
    </a>
  )
}
