const headings = new Map([
  ['summary', 'summary'],
  ['profile', 'summary'],
  ['professional summary', 'summary'],
  ['experience', 'experience'],
  ['work experience', 'experience'],
  ['professional experience', 'experience'],
  ['education', 'education'],
  ['skills', 'skills'],
  ['projects', 'projects'],
  ['certifications', 'certifications'],
  ['languages', 'languages'],
])

export function parseCv(text: string): Record<string, string> {
  const sections: Record<string, string[]> = { header: [] }
  let currentSection = 'header'

  for (const line of text.split(/\r?\n/)) {
    const heading = line.trim().replace(/:$/, '').trim().toLowerCase()
    const section = headings.get(heading)

    if (section) {
      currentSection = section
      sections[currentSection] ??= []
    } else {
      (sections[currentSection] ??= []).push(line)
    }
  }

  return Object.fromEntries(
    Object.entries(sections)
      .map(([key, lines]) => [key, lines.join('\n').trim()] as const)
      .filter(([, value]) => value.length > 0),
  )
}