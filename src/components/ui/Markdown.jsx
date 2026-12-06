import { Fragment } from 'react'

// A deliberately tiny Markdown renderer for task descriptions: headings, bold, inline code,
// code fences, bullet lists and paragraphs. It builds React elements (never raw HTML), so a
// description can't inject markup.
function inline(text, keyBase) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).filter(Boolean)
  return parts.map((p, i) => {
    if (p.startsWith('`')) return <code key={`${keyBase}${i}`}>{p.slice(1, -1)}</code>
    if (p.startsWith('**')) return <strong key={`${keyBase}${i}`}>{p.slice(2, -2)}</strong>
    return <Fragment key={`${keyBase}${i}`}>{p}</Fragment>
  })
}

export default function Markdown({ source }) {
  const lines = (source ?? '').split('\n')
  const out = []
  let i = 0
  let k = 0
  while (i < lines.length) {
    const line = lines[i]
    if (line.trim().startsWith('```')) {
      const buf = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) buf.push(lines[i++])
      i++
      out.push(<pre key={k++} className="ap-md__code"><code>{buf.join('\n')}</code></pre>)
    } else if (/^#{1,3}\s/.test(line)) {
      out.push(<h4 key={k++} className="ap-md__h">{inline(line.replace(/^#{1,3}\s/, ''), `h${k}`)}</h4>)
      i++
    } else if (/^\s*[-*]\s/.test(line)) {
      const items = []
      while (i < lines.length && /^\s*[-*]\s/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s/, ''))
      out.push(<ul key={k++}>{items.map((t, j) => <li key={j}>{inline(t, `l${k}${j}`)}</li>)}</ul>)
    } else if (!line.trim()) {
      i++
    } else {
      const buf = []
      while (i < lines.length && lines[i].trim() && !/^(```|#{1,3}\s|\s*[-*]\s)/.test(lines[i])) buf.push(lines[i++])
      out.push(<p key={k++}>{inline(buf.join(' '), `p${k}`)}</p>)
    }
  }
  return <div className="ap-md">{out}</div>
}
