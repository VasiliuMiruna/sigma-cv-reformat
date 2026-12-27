const terms = [
  { label: 'Python', pattern: /\bpython\b/i },
  { label: 'Git', pattern: /\bgit\b/i },
  { label: 'CI/CD/CT', pattern: /\bci\s*\/\s*cd(?:\s*\/\s*ct)?\b/i },
  { label: 'English', pattern: /\benglish\b/i },
  { label: 'Computer Science', pattern: /\bcomputer science\b/i },
  { label: 'Software Engineering', pattern: /\bsoftware engineering\b/i },
  { label: 'Technical training', pattern: /\btechnical training\b/i },
  { label: 'Onboarding', pattern: /\bonboarding\b/i },
  { label: 'Scania', pattern: /\bscania\b/i },
  { label: 'TRATON', pattern: /\btraton\b/i },
]

export function matchRequirement(requirement: string, cvText: string) {
  const relevantTerms = terms.filter(({ pattern }) => pattern.test(requirement))
  const lines = cvText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)

  const matches = relevantTerms.flatMap(({ label, pattern }) => {
    const excerpt = lines.find((line) => pattern.test(line))
    return excerpt ? [{ label, excerpt }] : []
  })

  const excerpts = [...new Set(matches.map(({ excerpt }) => excerpt))]

  return {
    years: 'Not verified',
    evidence: excerpts.length
      ? `Mentions found for ${matches.map(({ label }) => label).join(', ')}.\n${excerpts.join('\n')}`
      : 'Needs review. No automatic evidence found.',
  }
}