const norm = (t) =>
  t.toLowerCase().replace(/[\u064B-\u065F\u0670]/g, '').replace(/[’'`´.\-_\s]+/g, '')

// Known subjects fill their own rows. Unknown labels become EXTRA subjects (added automatically).
// Returns { map: {subjectName: text}, extras: [{name, aliases}] }
export function parseHomework(text, subjects) {
  const lookup = new Map()
  subjects.forEach((s) => [s.name, ...s.aliases].forEach((a) => lookup.set(norm(a), s.name)))
  const map = {}, extras = []
  let current = null
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const m = line.match(/^([^:：]{1,40})[:：]\s*(.*)$/)
    const label = m && m[1].trim()
    let subj = m && lookup.get(norm(m[1]))
    if (!subj && m && label.split(/\s+/).length <= 3 && !/\d/.test(label)) {
      subj = label
      lookup.set(norm(label), label)
      extras.push({ name: label, aliases: [] })
    }
    if (subj) {
      current = subj
      map[subj] = (map[subj] ? map[subj] + ' ' : '') + m[2]
    } else if (current) {
      map[current] += ' ' + line
    }
  }
  return { map, extras }
}
