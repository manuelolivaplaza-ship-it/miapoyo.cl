import {
  blankEntry, blankResume, entrySections, type Entry, type EntrySection, type Guide, type Resume, type ResumeContent,
} from "./model"

function folded(text: string) {
  return text.normalize("NFC").toLocaleLowerCase("es-CL").replace(/\s+/g, " ").trim()
}

function sourceContains(source: string, fragment: string) {
  const value = folded(fragment)
  if (!value || /\[(?:rut|correo|tel[eé]fono)\]/i.test(value)) return false
  const text = folded(source)
  const escaped = value.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&")
  return new RegExp("(?<![\\p{L}\\p{N}])" + escaped + "(?![\\p{L}\\p{N}])", "u").test(text)
}

const short = (value: string | undefined) => (value ?? "").trim().slice(0, 180)
const prose = (value: string | undefined) => (value ?? "").trim().slice(0, 1800)
const rows = (value: string) => value.split(/\n+/).map((line) => line.trim().replace(/^\s*[-•]\s+/, "")).filter(Boolean)
const unique = (values: string[]) => values.filter((value, index) => values.findIndex((other) => folded(value) === folded(other)) === index)
const notClaimed = /\b(?:nunca|no he|no tengo|no trabajé|no estudié|no sé|no manejo|no hice|quiero aprender|me gustaría aprender|oferta pide)\b/i

export function resumeFromGuide(guide: Guide): Resume {
  const resume = blankResume()
  resume.basics = { ...guide.basics }
  const answers = guide.answers
  resume.profile = prose(answers.profile)
  resume.skills = unique(answers.skills.split(/[,;·•\n]+/).map(short).filter((skill) => skill && !notClaimed.test(skill))).slice(0, 36)
  for (const section of entrySections) {
    resume[section] = rows(answers[section]).filter((row) => !notClaimed.test(row)).slice(0, 16).map((row): Entry => {
      const [title, organization, from, ...detail] = row.split("|")
      if (section === "experience" && organization === undefined) return { ...blankEntry, description: prose(title) }
      return { ...blankEntry, title: short(title), organization: short(organization), from: short(from), description: prose(detail.join(" | ")) }
    })
  }
  return resume
}

const sectionHeadings = {
  profile: /^(?:perfil(?: profesional)?|resumen(?: profesional)?|sobre m[ií]|objetivo(?: profesional)?|professional profile|summary)$/i,
  experience: /^(?:experiencia(?: laboral| profesional)?|trayectoria(?: laboral)?|proyectos|work experience|experience)$/i,
  education: /^(?:educaci[oó]n|estudios|formaci[oó]n(?: acad[eé]mica)?|education)$/i,
  skills: /^(?:habilidades(?: t[eé]cnicas)?|competencias|herramientas|skills)$/i,
  courses: /^(?:cursos(?: y certificaciones)?|certificaciones|certificaciones y cursos|courses(?: and certifications)?|certifications)$/i,
  languages: /^(?:idiomas?|languages)$/i,
}

const emailPattern = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/u
const phonePattern = /(?<![\p{L}\d])(?:\+56\s?)?(?:9[ .-]?\d{4}[ .-]?\d{4}|2[ .-]?\d{4}[ .-]?\d{4})(?!\d)/u
const profileUrl = /(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/in\/|github\.com\/)[\w./%-]+/i
const dateLine = /^(?:(?:[a-záéíóú]{3,10}\.?\s+(?:de\s+)?)?(?:[01]?\d[/.])?(?:18|19|20)\d{2}|actualidad|presente|en curso|present)(?:\s*(?:(?:-|–|—|a|hasta|to)\s*)(?:(?:[a-záéíóú]{3,10}\.?\s+(?:de\s+)?)?(?:[01]?\d[/.])?(?:18|19|20)\d{2}|actualidad|presente|en curso|present))?$/i
const dateSeparator = /\s+(?:[-–—]|a|hasta|to)\s+|[–—]|(?<=\d)-(?=\d{4}\b)/i

function importEntries(section: EntrySection, input: string) {
  const entries: Entry[] = []
  let current: Entry | undefined
  function start(entry: Entry) {
    if (entries.length >= 16) {
      current = undefined
      return
    }
    current = entry
    entries.push(current)
  }
  for (const source of input.split(/\n+/).map((line) => line.trim()).filter(Boolean)) {
    const bullet = /^[•●▪◦*-]\s*/.test(source)
    const text = source.replace(/^[•●▪◦*-]\s*/, "")
    if (!text) continue

    if (dateLine.test(text)) {
      if (!current) start({ ...blankEntry })
      if (current) {
        const [from, to] = text.split(dateSeparator)
        current.from = current.from || short(from)
        current.to = short(to) || current.to
      }
    } else if (!bullet && text.includes("|")) {
      const [title, organization, from, ...detail] = text.split("|")
      start({ ...blankEntry, title: short(title), organization: short(organization), from: short(from), description: prose(detail.join(" | ")) })
    } else if (section === "languages" && text.includes(":")) {
      const [title, organization] = text.split(":")
      start({ ...blankEntry, title: short(title), organization: short(organization) })
    } else if (bullet || /[.!?]$/.test(text) || text.split(/\s+/).length >= 10 || current?.description && /^[a-záéíóúñ]/.test(text)) {
      if (!current) start({ ...blankEntry })
      if (current) current.description = prose([current.description, text].filter(Boolean).join("\n"))
    } else if (current?.title && !current.organization && !current.from && !current.description && section !== "languages") {
      current.organization = short(text)
    } else {
      start({ ...blankEntry, title: short(text) })
    }
  }
  return entries
}

function sectionEvidence(text: string) {
  const answers: Guide["answers"] = { profile: "", experience: "", education: "", skills: "", courses: "", languages: "" }
  const header: string[] = []
  let current: keyof Guide["answers"] | null = null
  for (const raw of text.replace(/\r\n?/g, "\n").split(/\n+/).map((line) => line.trim()).filter(Boolean)) {
    const heading = raw.replace(/[:\s]+$/, "").trim()
    const section = (Object.keys(sectionHeadings) as (keyof typeof sectionHeadings)[]).find((key) => sectionHeadings[key].test(heading))
    if (section) current = section
    else if (current) answers[current] += (answers[current] ? "\n" : "") + raw
    else header.push(raw)
  }
  return { answers, header }
}

export function resumeFromText(text: string) {
  const { answers, header: headerLines } = sectionEvidence(text)
  const guide: Guide = {
    basics: {
      ...blankResume().basics,
      email: short(text.match(emailPattern)?.[0]),
      phone: short(text.match(phonePattern)?.[0]),
      url: short(text.match(profileUrl)?.[0]),
    },
    answers,
  }
  const header: string[] = []
  for (const raw of headerLines) {
    if (!emailPattern.test(raw) && !phonePattern.test(raw) && !profileUrl.test(raw)) {
      header.push(raw)
    } else if (!guide.basics.location) {
      const location = raw.split(/\s+[·|]\s+/).find((part) => part.includes(",") && !emailPattern.test(part) && !phonePattern.test(part) && !profileUrl.test(part))
      guide.basics.location = short(location)
    }
  }
  if (header[0] && header[0].length <= 70 && header[0].split(/\s+/).length <= 7 && !/\d/.test(header[0])) {
    guide.basics.name = short(header.shift())
  }
  if (header[0] && header[0].length <= 100 && header[0].split(/\s+/).length <= 10) guide.basics.role = short(header.shift())
  if (header.length) guide.answers.profile = prose([header.join("\n"), guide.answers.profile].filter(Boolean).join("\n"))
  const fallback = resumeFromGuide(guide)
  for (const section of entrySections) fallback[section] = importEntries(section, guide.answers[section])
  if (!fallback.profile && !fallback.experience.length && !fallback.education.length && !fallback.skills.length && !fallback.courses.length && !fallback.languages.length) {
    const notes = text.split(/\r?\n/).filter((line) => !emailPattern.test(line) && !phonePattern.test(line) && !profileUrl.test(line))
    fallback.profile = prose(notes.join("\n"))
  }
  return fallback
}

export function groundModel(model: ResumeContent, baseline: Resume, source: string | Guide): Resume {
  const imported = typeof source === "string" ? sectionEvidence(source) : null
  const answers = typeof source === "string" ? imported?.answers : source.answers
  const inputFor = (section: keyof Guide["answers"]) => answers?.[section] ?? ""
  const grounded = (input: string, value: string) => sourceContains(input, value) ? value.trim() : ""
  const resume: Resume = { ...baseline, basics: { ...baseline.basics } }
  if (imported) {
    for (const field of ["name", "role", "location"] as const) {
      resume.basics[field] = grounded(imported.header.slice(0, 8).join("\n"), model.basics[field]) || baseline.basics[field]
    }
  }
  const profile = inputFor("profile")
  resume.profile = (!notClaimed.test(profile) && grounded(profile, model.profile)) || baseline.profile
  const skills = unique(model.skills.map((skill) => {
    const record = rows(inputFor("skills")).find((line) => !notClaimed.test(line) && sourceContains(line, skill))
    return record ? skill.trim() : ""
  }).filter(Boolean))
  resume.skills = skills.length ? skills : baseline.skills
  for (const section of entrySections) {
    const evidence = inputFor(section)
    const records = imported
      ? importEntries(section, evidence).map((entry) => Object.values(entry).filter(Boolean).join("\n"))
      : rows(evidence)
    const entries = model[section].flatMap((entry): Entry[] => {
      const approved = records.find((record) => !notClaimed.test(record) && [entry.title, entry.organization, entry.from, entry.to]
        .filter((value) => value.trim()).every((value) => sourceContains(record, value)) &&
        Boolean(grounded(record, entry.title) || grounded(record, entry.description)))
      if (!approved) return []
      return [{
        title: grounded(approved, entry.title), organization: grounded(approved, entry.organization),
        from: grounded(approved, entry.from), to: grounded(approved, entry.to), description: grounded(approved, entry.description),
      }]
    })
    if (entries.length) resume[section] = entries
  }
  return resume
}
