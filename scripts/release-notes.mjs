import { readFileSync } from 'node:fs'

const version = /^v?((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*)?(?:\+[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*)?)$/

export function releaseNotes(tag, markdown) {
  const wanted = version.exec(tag)?.[1]
  if (!wanted) throw Error('Expected a version tag such as v0.1.0.')

  const lines = []
  let selected = false
  let matches = 0
  let fence
  for (const line of markdown.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    // A Markdown example can itself contain changelog headings.
    if (fence) {
      if (fence.test(line)) fence = undefined
    } else {
      const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1]
      if (marker) fence = new RegExp('^ {0,3}' + marker[0] + '{' + marker.length + ',}\\s*$')
      if (/^ {0,3}#{1,2}(?:\s|$)/.test(line)) {
        const heading = /^ {0,3}##\s+(?:\[([^\]]+)\]|(\S+))(?:\s+-\s+\d{4}-\d{2}-\d{2})?\s*$/.exec(line)
        selected = !!heading && version.exec(heading[1] ?? heading[2])?.[1] === wanted
        if (selected) matches++
        continue
      }
    }
    if (selected) lines.push(line)
  }
  const notes = lines.join('\n').replace(/^([ \t]*\n)+/, '').trimEnd()
  if (matches !== 1 || !notes) throw Error('Expected one nonempty ## [' + wanted + '] section in CHANGELOG.md.')
  return notes
}

if (process.argv[1] === import.meta.filename) {
  try {
    console.log(releaseNotes(process.argv[2], readFileSync('CHANGELOG.md', 'utf8')))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
