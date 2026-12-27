import { DOMParser, XMLSerializer } from '@xmldom/xmldom'
import PizZip from 'pizzip'

const wordNamespace =
  'http://schemas.openxmlformats.org/wordprocessingml/2006/main'

const candidateFields = [
  ['candidate', 'Candidate name and email', /candidate first and last name/i],
  ['summary', 'Candidate summary', /candidate summary/i],
  ['scania', 'Previous work at Scania', /worked in scania/i],
  ['location', 'Candidate location', /candidate.s location/i],
  ['notice', 'Availability / notice period', /availability\s*\/\s*notice period/i],
  ['interview', 'Availability for interview', /availability for interview/i],
  ['travel', 'Booked holidays or travel', /holidays\s*\/\s*travels/i],
] as const

export const supplierLabels: Record<string, string> = Object.fromEntries([
  ...candidateFields.map(([key, label]) => [key, label]),
  ['candidate_cv', 'Candidate CV'],
])

function readForm(buffer: Buffer) {
  const zip = new PizZip(buffer)
  const xml = zip.file('word/document.xml')
  if (!xml) throw new Error('The Word document body is missing.')

  const document = new DOMParser().parseFromString(xml.asText(), 'application/xml')
  type WordElement = NonNullable<typeof document.documentElement>

  function directChildren(parent: WordElement, name: string) {
    return Array.from(parent.getElementsByTagNameNS(wordNamespace, name))
      .filter((child) => child.parentNode === parent)
  }

  function cellText(cell: WordElement) {
    return Array.from(cell.getElementsByTagNameNS(wordNamespace, 't'))
      .map((node) => node.textContent ?? '')
      .join('')
      .replace(/\s+/g, ' ')
      .trim()
  }

  const targets = new Map<string, WordElement>()
  const tables = Array.from(document.getElementsByTagNameNS(wordNamespace, 'tbl'))

  for (const table of tables) {
    const rows = directChildren(table, 'tr')
      .map((row) => directChildren(row, 'tc'))

    const firstCell = rows[0]?.[0]

    if (firstCell && /candidate first and last name/i.test(cellText(firstCell))) {
      for (const [labelCell, answerCell] of rows) {
        if (!labelCell || !answerCell) continue

        const label = cellText(labelCell)
        const field = candidateFields.find(([, , pattern]) => pattern.test(label))
        if (field) targets.set(field[0], answerCell)
      }
    }

    const cvRow = rows.findIndex(([cell]) =>
      cell ? /^candidate cv\s*:/i.test(cellText(cell)) : false,
    )

    if (cvRow >= 0) {
      const answerCell = rows[cvRow + 1]?.[0]
      if (answerCell) targets.set('candidate_cv', answerCell)
    }
  }

  return { zip, document, targets, directChildren }
}

export function isSupplierForm(buffer: Buffer) {
  return readForm(buffer).targets.size === Object.keys(supplierLabels).length
}

export function suggestSupplierValues(
  text: string,
  sections: Record<string, string>,
): Record<string, string> {
  const openingLines = (sections.header ?? text)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  const name = openingLines.slice(0, 4).find((line) =>
    /^[\p{L}\p{M} .’'-]+$/u.test(line) &&
    line.split(/\s+/).length >= 2 &&
    line.split(/\s+/).length <= 5 &&
    !/^(?:curriculum vitae|résumé|resume)$/i.test(line),
  )

  const email = text.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0]
  const summary = sections.summary ?? openingLines.find((line) => line.length >= 100)

  const candidateCv = [
    ['Employment', sections.employment],
    ['Experience', sections.experience],
    ['Education', sections.education],
    ['Skills', sections.skills],
    ['Languages', sections.languages],
  ]
    .filter(([, value]) => value)
    .map(([heading, value]) => `${heading}\n${value}`)
    .join('\n\n')

  const missing = 'Not provided in CV'

  return {
    candidate: [name ?? `Name: ${missing}`, email ?? `Email: ${missing}`].join('\n'),
    summary: summary ?? missing,
    scania: missing,
    location: missing,
    notice: missing,
    interview: missing,
    travel: missing,
    candidate_cv: candidateCv || missing,
  }
}

export function fillSupplierForm(buffer: Buffer, values: Record<string, string>) {
  const { zip, document, targets, directChildren } = readForm(buffer)

  if (targets.size !== Object.keys(supplierLabels).length) {
    throw new Error('Could not locate all answer cells in the supplier template.')
  }

  for (const [key, cell] of targets) {
    const paragraphs = directChildren(cell, 'p')
    const paragraph = paragraphs[0] ?? document.createElementNS(wordNamespace, 'w:p')

    if (!paragraph.parentNode) cell.appendChild(paragraph)

    // Keep the first paragraph's formatting and replace its contents.
    for (const child of Array.from(paragraph.childNodes)) {
      if (child.nodeName !== 'w:pPr') paragraph.removeChild(child)
    }

    for (const extra of paragraphs.slice(1)) {
      cell.removeChild(extra)
    }

    const run = document.createElementNS(wordNamespace, 'w:r')

    for (const [index, line] of (values[key] ?? '').split(/\r\n|\r|\n/).entries()) {
      if (index > 0) run.appendChild(document.createElementNS(wordNamespace, 'w:br'))

      const text = document.createElementNS(wordNamespace, 'w:t')
      text.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve')
      text.textContent = line
      run.appendChild(text)
    }

    paragraph.appendChild(run)
  }

  zip.file('word/document.xml', new XMLSerializer().serializeToString(document))
  return zip.generate({ type: 'nodebuffer' })
}