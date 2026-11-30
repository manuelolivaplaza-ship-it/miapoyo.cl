import assert from "node:assert/strict"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import mammoth from "mammoth"
import { extractText, getDocumentProxy } from "unpdf"
import { cvFixture } from "./resume-fixture"
import { renderResume } from "../../lib/resume/export"
import { blankGuide, fileBase, moveSection, sections } from "../../lib/resume/model"
import { CV_STORAGE_KEY, expiryAfterActivity, readCvRecords } from "../../lib/resume/retention"
import { offerMatch, scoreResume } from "../../lib/resume/score"
import { groundModel, resumeFromGuide, resumeFromText } from "../../lib/resume/source"
import { deleteSavedCv, hasSavedCv, loadSavedCv, saveCv } from "../../lib/resume/storage"
import { applyEdit, inferEdit } from "../../lib/resume/suggestions"

async function main() {
  const guide = structuredClone(blankGuide)
  guide.basics.name = "Persona de Prueba"
  guide.answers.experience = "Analista | Equipo A | 2024 | Preparé reportes mensuales en Excel."
  guide.answers.skills = "Excel, SQL"
  const baseline = resumeFromGuide(guide)
  const invented = structuredClone(baseline)
  invented.experience[0] = { ...invented.experience[0], organization: "Otra empresa", to: "2026", description: "Preparé 300 reportes." }
  invented.skills = ["Python"]
  const guarded = groundModel(invented, baseline, guide)
  assert.equal(guarded.experience[0].organization, "Equipo A")
  assert.equal(guarded.experience[0].to, "")
  assert.equal(guarded.experience[0].description, "Preparé reportes mensuales en Excel.")
  assert.deepEqual(guarded.skills, ["Excel", "SQL"])

  const polished = applyEdit(cvFixture, inferEdit("Mejora este logro", false), "")
  assert.match(polished.resume.experience[0].description, /^Preparé 24 reportes/)
  assert.equal(polished.resume.experience[0].organization, cvFixture.experience[0].organization)
  const short = applyEdit(cvFixture, inferEdit("Hazlo más corto", false), "")
  assert.ok(short.resume.experience[0].description.length < cvFixture.experience[0].description.length)
  const translated = applyEdit(cvFixture, inferEdit("Tradúcelo al inglés", false), "")
  assert.equal(translated.resume.language, "en")
  assert.equal(translated.resume.basics.role, "Data Analyst")
  assert.equal(translated.resume.experience[0].organization, cvFixture.experience[0].organization)
  const offer = "Analista de datos. Requisitos: Excel, SQL, Power BI y Python."
  const match = offerMatch(cvFixture, offer)
  assert.deepEqual(match.courses.map(({ term }) => term), ["Power BI", "Python"])
  assert.ok(match.percent !== null && match.percent < 100 && match.percent > 0)
  assert.equal(scoreResume(cvFixture).value, 100)
  assert.equal(moveSection([...sections], "profile", "skills")[3], "profile")
  assert.equal(fileBase("María Ñúñez ..."), "cv-maria-nunez")

  const temp = process.argv[2]
  if (temp) await mkdir(temp, { recursive: true })
  for (const template of ["clasica", "moderna", "compacta"] as const) {
    const pdf = Buffer.from(await (await renderResume({ ...cvFixture, template }, "pdf")).arrayBuffer())
    const parsed = await extractText(await getDocumentProxy(new Uint8Array(pdf)), { mergePages: true })
    assert.equal(parsed.totalPages, 1)
    assert.match(parsed.text, /Persona de Prueba/)
    assert.match(parsed.text, /Preparación y análisis/)
    assert.match(parsed.text, /Habilidades/)
    const imported = resumeFromText(parsed.text)
    assert.equal(imported.experience.length, 1)
    assert.equal(imported.experience[0].organization, "Equipo de Prueba")
    assert.equal(imported.experience[0].to, "2024")
    assert.match(imported.experience[0].description, /Preparé reportes semanales/)
    assert.equal(imported.education.length, 1)
    assert.deepEqual(imported.skills, cvFixture.skills)
    if (temp) await writeFile(join(temp, template + ".pdf"), pdf)
  }
  const word = Buffer.from(await (await renderResume(cvFixture, "docx")).arrayBuffer())
  const { value } = await mammoth.extractRawText({ buffer: word })
  assert.match(value, /Educación/)
  assert.match(value, /Preparé reportes/)
  const importedWord = resumeFromText(value)
  assert.equal(importedWord.basics.email, cvFixture.basics.email)
  assert.equal(importedWord.experience.length, 1)
  assert.equal(importedWord.education.length, 1)
  if (temp) await writeFile(join(temp, "prueba.docx"), word)

  const local = new Map<string, string>()
  Object.defineProperty(globalThis, "window", {
    value: { localStorage: { getItem: (key: string) => local.get(key) ?? null, setItem: (key: string, value: string) => local.set(key, value), removeItem: (key: string) => local.delete(key) } },
    configurable: true,
  })
  assert.equal(new Date(expiryAfterActivity(new Date("2024-02-29T12:00:00Z"))).toISOString(), "2025-02-28T12:00:00.000Z")
  const email = "pruebas@example.invalid"
  const password = "clave-local-de-prueba"
  assert.equal(await hasSavedCv(email), false)
  await saveCv(email, password, cvFixture)
  assert.ok(!(local.get(CV_STORAGE_KEY) ?? "").includes(cvFixture.basics.name))
  assert.equal(await hasSavedCv("otra-persona@example.invalid"), false)
  await assert.rejects(loadSavedCv(email, "clave-incorrecta"))
  assert.deepEqual(await loadSavedCv(email, password), cvFixture)
  await deleteSavedCv(email, password)
  assert.equal(await hasSavedCv(email), false)
  local.set(CV_STORAGE_KEY, JSON.stringify([{ owner: "hash", salt: "", iv: "", ciphertext: "", expiresAt: 1 }]))
  assert.deepEqual(readCvRecords(), [])
  assert.equal(local.has(CV_STORAGE_KEY), false)

  console.log("Verificado: origen de datos, sugerencias, orden, calce, tres PDF, DOCX y guardado cifrado con vencimiento.")
}

main().catch((error) => { console.error(error); process.exitCode = 1 })
