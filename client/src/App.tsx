// 

import { useRef, useState } from 'react'
import { renderAsync } from 'docx-preview'
import { parseAssignment } from './parseAssignment'
import { matchRequirement } from './matchRequirements'
import './App.css'

type FieldMapping = {
  source: string
  text: string
}

type TemplateBlock = {
  id: string
  text: string
}

type UploadResult = {
  text: string
  sections?: Record<string, string>
  placeholderNames?: string[]
  templateBlocks?: TemplateBlock[]
  supplierForm?: boolean
  fieldLabels?: Record<string, string>
  suggestedValues?: Record<string, string>
}

const suggestedSections = new Map([
  ['career_history', 'experience'],
  ['work_history', 'experience'],
  ['expertise', 'skills'],
])

export default function App() {
  const [cv, setCv] = useState<File | null>(null)
  const [template, setTemplate] = useState<File | null>(null)
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null)
  const [mapping, setMapping] = useState<Record<string, FieldMapping>>({})
  const [blockReplacements, setBlockReplacements] = useState<Record<string, string>>({})
  const [selectedBlockId, setSelectedBlockId] = useState('')
  const [selectedSection, setSelectedSection] = useState('')
  const [assignmentText, setAssignmentText] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState<'upload' | 'preview' | 'download' | null>(null)
  const [showWordPreview, setShowWordPreview] = useState(false)
  const previewRef = useRef<HTMLDivElement>(null)

  const sections = uploadResult?.sections ?? {}
  const placeholderNames = uploadResult?.placeholderNames ?? []
  const templateBlocks = uploadResult?.templateBlocks ?? []
  const selectedBlock = templateBlocks.find((block) => block.id === selectedBlockId)
  const replacements = Object.entries(blockReplacements)

  const requirements = parseAssignment(assignmentText)
  const requirementRows = requirements.map((requirement) => ({
    ...requirement,
    ...(uploadResult
      ? matchRequirement(requirement.text, uploadResult.text)
      : { years: 'Pending', evidence: 'Process a CV to look for evidence.' }),
  }))

  const canExport = Boolean(
    template &&
    uploadResult &&
    (placeholderNames.length > 0 || replacements.length > 0),
  )

  function resetResults() {
    setUploadResult(null)
    setMapping({})
    setBlockReplacements({})
    setSelectedBlockId('')
    setSelectedSection('')
    setShowWordPreview(false)
    setMessage('')
  }

  async function sendFiles() {
    if (!cv || !template || busy) return

    resetResults()
    setBusy('upload')

    const formData = new FormData()
    formData.append('cv', cv)
    formData.append('template', template)

    try {
      const response = await fetch('/api/uploads', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const error = await response.json().catch(() => null)
        setMessage(error?.error ?? 'Could not process the files.')
        return
      }

      const result: UploadResult = await response.json()
      const detectedSections = result.sections ?? {}
      const names = result.placeholderNames ?? []

      const initialMapping = Object.fromEntries(
        names.map((name) => {
          if (result.supplierForm) {
            return [name, {
              source: '',
              text: result.suggestedValues?.[name] ?? '',
            }]
          }

          const suggested = Object.hasOwn(detectedSections, name)
            ? name
            : suggestedSections.get(name) ?? ''
          const source = Object.hasOwn(detectedSections, suggested) ? suggested : ''

          return [name, { source, text: detectedSections[source] ?? '' }]
        }),
      )

      setMapping(initialMapping)
      setUploadResult(result)
      setMessage('Files processed. Review the fields or preview the Word document.')
    } catch {
      setMessage('Could not process the files. Check that Express is running.')
    } finally {
      setBusy(null)
    }
  }

  function updateMapping(name: string, field: FieldMapping) {
    setMapping((previous) => ({ ...previous, [name]: field }))
    setShowWordPreview(false)
  }

  function saveReplacement() {
    if (!selectedBlockId || !selectedSection) return

    const text = sections[selectedSection]
    if (text === undefined) return

    setBlockReplacements((previous) => ({
      ...previous,
      [selectedBlockId]: text,
    }))
    setShowWordPreview(false)
    setMessage('Replacement saved.')
  }

  async function exportWord(action: 'preview' | 'download') {
    if (!template || !uploadResult || !canExport || busy) return

    const values = placeholderNames.length > 0
      ? Object.fromEntries(
          placeholderNames.map((name) => [name, mapping[name]?.text ?? '']),
        )
      : blockReplacements

    const formData = new FormData()
    formData.append('template', template)
    formData.append('values', JSON.stringify(values))

    if (uploadResult.supplierForm) {
      formData.append('mode', 'supplier')
    } else if (placeholderNames.length === 0) {
      formData.append('mode', 'paragraphs')
    }

    setBusy(action)
    setMessage('')
    if (action === 'preview') setShowWordPreview(false)

    try {
      const response = await fetch('/api/export/word', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const error = await response.json().catch(() => null)
        setMessage(error?.error ?? 'Could not generate the Word document.')
        return
      }

      const file = await response.blob()

      if (action === 'preview') {
        const container = previewRef.current
        if (!container) return
        await renderAsync(file, container)
        setShowWordPreview(true)
        return
      }

      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = uploadResult.supplierForm
        ? 'filled-supplier-cv.docx'
        : 'filled-cv.docx'
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
      setMessage('Word download started.')
    } catch {
      setMessage('Could not generate or display the Word document.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <main className="cv-app">
      <header className="cv-header">
        <h1>CV Reformat</h1>
      </header>

      <div className="cv-content">
        <div className="cv-input-grid">
          <section className="cv-panel">
            <h2>Assignment</h2>

            <label htmlFor="assignment">Paste assignment text</label>
            <textarea
              id="assignment"
              rows={12}
              value={assignmentText}
              onChange={(event) => setAssignmentText(event.currentTarget.value)}
            />

            {assignmentText.trim() && requirements.length === 0 && (
              <p>No requirements found under a recognized heading.</p>
            )}
          </section>

          <section className="cv-panel cv-controls">
            <h2>Files and export</h2>

            <label>
              Source CV
              <br />
              <input
                type="file"
                accept=".docx"
                disabled={Boolean(busy)}
                onChange={(event) => {
                  setCv(event.currentTarget.files?.[0] ?? null)
                  resetResults()
                }}
              />
            </label>

            <label>
              Destination template
              <br />
              <input
                type="file"
                accept=".docx"
                disabled={Boolean(busy)}
                onChange={(event) => {
                  setTemplate(event.currentTarget.files?.[0] ?? null)
                  resetResults()
                }}
              />
            </label>

            <button type="button" onClick={sendFiles} disabled={!cv || !template || Boolean(busy)}>
              {busy === 'upload' ? 'Processing…' : 'Send files'}
            </button>
            <button type="button" onClick={() => exportWord('preview')} disabled={!canExport || Boolean(busy)}>
              {busy === 'preview' ? 'Preparing preview…' : 'Preview Word'}
            </button>
            <button type="button" onClick={() => exportWord('download')} disabled={!canExport || Boolean(busy)}>
              {busy === 'download' ? 'Preparing document…' : 'Download Word'}
            </button>

            <p role="status">{message}</p>
          </section>
        </div>

        <section className="cv-panel" hidden={!showWordPreview}>
          <h2>Word preview</h2>
          <div className="cv-document" ref={previewRef} />
        </section>

        {placeholderNames.length > 0 && (
          <details className="cv-panel">
            <summary>
              {uploadResult?.supplierForm ? 'Review candidate fields' : 'Map CV content'}
            </summary>

            {placeholderNames.map((name) => {
              const field = mapping[name] ?? { source: '', text: '' }

              return (
                <fieldset key={name} disabled={Boolean(busy)}>
                  <legend>
                    {uploadResult?.fieldLabels?.[name] ?? `{{${name}}}`}
                  </legend>

                  <label>
                    Use CV section{' '}
                    <select
                      value={field.source}
                      onChange={(event) => {
                        const source = event.currentTarget.value
                        updateMapping(name, {
                          source,
                          text: source ? sections[source] ?? '' : field.text,
                        })
                      }}
                    >
                      <option value="">Edit text directly</option>
                      {Object.keys(sections).map((section) => (
                        <option key={section} value={section}>{section}</option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Text to insert
                    <textarea
                      rows={4}
                      value={field.text}
                      onChange={(event) => updateMapping(name, {
                        ...field,
                        text: event.currentTarget.value,
                      })}
                    />
                  </label>
                </fieldset>
              )
            })}
          </details>
        )}

        {templateBlocks.length > 0 && (
          <section className="cv-panel">
            <h2>Replace template paragraphs</h2>

            <fieldset disabled={Boolean(busy)}>
              <label>
                Template paragraph{' '}
                <select
                  value={selectedBlockId}
                  onChange={(event) => setSelectedBlockId(event.currentTarget.value)}
                >
                  <option value="">Choose a paragraph</option>
                  {templateBlocks.map((block) => (
                    <option key={block.id} value={block.id}>
                      {block.text.length > 100 ? `${block.text.slice(0, 100)}…` : block.text}
                    </option>
                  ))}
                </select>
              </label>

              {selectedBlock && <p>{selectedBlock.text}</p>}

              <label>
                Replace with CV section{' '}
                <select
                  value={selectedSection}
                  onChange={(event) => setSelectedSection(event.currentTarget.value)}
                >
                  <option value="">Choose a section</option>
                  {Object.keys(sections).map((section) => (
                    <option key={section} value={section}>{section}</option>
                  ))}
                </select>
              </label>

              {selectedSection && (
                <pre style={{ whiteSpace: 'pre-wrap' }}>{sections[selectedSection]}</pre>
              )}

              <button
                type="button"
                onClick={saveReplacement}
                disabled={!selectedBlockId || !selectedSection}
              >
                Save replacement
              </button>
            </fieldset>

            {replacements.length > 0 && (
              <ul>
                {replacements.map(([id]) => (
                  <li key={id}>
                    {templateBlocks.find((block) => block.id === id)?.text ?? id}
                    {' '}
                    <button
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() => {
                        setBlockReplacements((previous) => {
                          const next = { ...previous }
                          delete next[id]
                          return next
                        })
                        setShowWordPreview(false)
                      }}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {requirementRows.length > 0 && (
          <section className="cv-panel">
            <h2>Assignment requirements for review</h2>
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">JP Requirement</th>
                    <th scope="col">Candidate Experience (Years)</th>
                    <th scope="col">Evidence / Example</th>
                  </tr>
                </thead>
                <tbody>
                  {requirementRows.map((row, index) => (
                    <tr key={index}>
                      <td><strong>{row.group}</strong><br />{row.text}</td>
                      <td>{row.years}</td>
                      <td style={{ whiteSpace: 'pre-wrap' }}>{row.evidence}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {uploadResult?.text && (
          <details className="cv-panel">
            <summary>Original CV text</summary>
            <pre style={{ whiteSpace: 'pre-wrap' }}>{uploadResult.text}</pre>
          </details>
        )}
      </div>
    </main>
  )
}