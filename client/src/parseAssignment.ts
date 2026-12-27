type RequirementGroup = 'Must have' | 'Nice to have'

const headings = new Map<string, RequirementGroup>([
  ['must have', 'Must have'],
  ['must haves', 'Must have'],
  ['requirements', 'Must have'],
  ['required qualifications', 'Must have'],
  ['mandatory requirements', 'Must have'],
  ['nice to have', 'Nice to have'],
  ['preferred qualifications', 'Nice to have'],
  ['desirable skills', 'Nice to have'],
])

const sectionBoundaries = new Set([
  'assignment overview',
  'responsibilities',
  'education',
  'experience',
  'language',
  'languages',
  'personal / soft skills',
  'other specifications',
])

export function parseAssignment(text: string) {
  const requirements: { group: RequirementGroup; text: string }[] = []
  let group: RequirementGroup | undefined

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line) continue

    const heading = line
      .replace(/^#{1,6}\s+/, '')
      .replaceAll('**', '')
      .replace(/:$/, '')
      .replaceAll('-', ' ')
      .replace(/\s+/g, ' ')
      .toLowerCase()
      .trim()

    const nextGroup = headings.get(heading)
    if (nextGroup) {
      group = nextGroup
      continue
    }

    if (sectionBoundaries.has(heading) || /^please note:/i.test(line)) {
      group = undefined
      continue
    }

    if (group) {
      const requirement = line.replace(/^(?:[-*•–]|\d+[.)])\s+/, '')
      requirements.push({ group, text: requirement })
    }
  }

  return requirements
}