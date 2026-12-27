import { DOMParser, XMLSerializer } from '@xmldom/xmldom'
import PizZip from 'pizzip'

const wordNamespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'

export function readTemplateBlocks(buffer: Buffer) {
  const zip = new PizZip(buffer)
  const documentXml = zip.file('word/document.xml')

  if (!documentXml) {
    throw new Error('The Word document body is missing.')
  }

  const document = new DOMParser().parseFromString(
    documentXml.asText(),
    'application/xml',
  )

  const paragraphs = Array.from(
    document.getElementsByTagNameNS(wordNamespace, 'p'),
  )

  return paragraphs
    .map((paragraph, index) => {
      const runs = Array.from(
        paragraph.getElementsByTagNameNS(wordNamespace, 't'),
      )

      return {
        id: `paragraph-${index}`,
        text: runs.map((run) => run.textContent ?? '').join('').trim(),
      }
    })
    .filter((block) => block.text.length > 0)
}

export function replaceTemplateBlocks(
  buffer: Buffer,
  replacements: Record<string, string>,
) {
  const zip = new PizZip(buffer)
  const documentXml = zip.file('word/document.xml')
  if (!documentXml) throw new Error('The Word document body is missing.')

  const document = new DOMParser().parseFromString(
    documentXml.asText(),
    'application/xml',
  )
  const paragraphs = Array.from(
    document.getElementsByTagNameNS(wordNamespace, 'p'),
  )

  for (const [id, text] of Object.entries(replacements)) {
    const match = /^paragraph-(\d+)$/.exec(id)
    const paragraph = match ? paragraphs[Number(match[1])] : undefined

    if (!paragraph || paragraph.getElementsByTagNameNS(wordNamespace, 'p').length) {
      throw new Error(`Unsupported template paragraph: ${id}`)
    }

    const textNodes = Array.from(
      paragraph.getElementsByTagNameNS(wordNamespace, 't'),
    )
    const first = textNodes[0]
    const run = first?.parentNode
    if (!first || !run) throw new Error(`No editable text in ${id}`)

    const [firstLine = '', ...remainingLines] = text.split(/\r\n|\r|\n/)
    first.textContent = firstLine
    first.setAttribute('xml:space', 'preserve')

    for (const node of textNodes.slice(1)) {
      node.textContent = ''
    }

    const originalNext = first.nextSibling
    for (const line of remainingLines) {
      const breakNode = document.createElementNS(wordNamespace, 'w:br')
      const textNode = document.createElementNS(wordNamespace, 'w:t')
      textNode.setAttribute('xml:space', 'preserve')
      textNode.textContent = line
      run.insertBefore(breakNode, originalNext)
      run.insertBefore(textNode, originalNext)
    }
  }

  zip.file('word/document.xml', new XMLSerializer().serializeToString(document))
  return zip.generate({ type: 'nodebuffer' })
}