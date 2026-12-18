/**
 * Markdown simplu → HTML sigur (totul e escapat înainte de formatare).
 * Suportă: # titluri, **bold**, *italic*, `cod`, liste - / 1., bife - [ ] / - [x], linkuri http(s), > citat, paragrafe.
 */
function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

function inline(s: string): string {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/(^|\s)(https?:\/\/[^\s<]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>')
}

export function renderMarkdown(src: string): string {
  const out: string[] = []
  let list: 'ul' | 'ol' | null = null
  let para: string[] = []
  const flushPara = () => { if (para.length) { out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = [] } }
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null } }

  for (const raw of src.split('\n')) {
    const line = raw.trimEnd()
    let m: RegExpMatchArray | null
    if (!line.trim()) { flushPara(); closeList(); continue }
    if ((m = line.match(/^(#{1,3})\s+(.*)$/))) {
      flushPara(); closeList()
      const n = m[1]!.length
      out.push(`<h${n}>${inline(m[2]!)}</h${n}>`)
    } else if ((m = line.match(/^\s*[-*]\s+\[( |x|X)\]\s+(.*)$/))) {
      flushPara(); if (list !== 'ul') { closeList(); out.push('<ul>'); list = 'ul' }
      const done = m[1] !== ' '
      out.push(`<li class="task${done ? ' done' : ''}"><span class="box">${done ? '✓' : ''}</span>${inline(m[2]!)}</li>`)
    } else if ((m = line.match(/^\s*[-*]\s+(.*)$/))) {
      flushPara(); if (list !== 'ul') { closeList(); out.push('<ul>'); list = 'ul' }
      out.push(`<li>${inline(m[1]!)}</li>`)
    } else if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) {
      flushPara(); if (list !== 'ol') { closeList(); out.push('<ol>'); list = 'ol' }
      out.push(`<li>${inline(m[1]!)}</li>`)
    } else if ((m = line.match(/^>\s?(.*)$/))) {
      flushPara(); closeList()
      out.push(`<blockquote>${inline(m[1]!)}</blockquote>`)
    } else {
      closeList(); para.push(line)
    }
  }
  flushPara(); closeList()
  return out.join('')
}

/** Text simplu (pt. previzualizări în listă și căutare). */
export function stripMarkdown(src: string): string {
  return src.replace(/^#{1,3}\s+/gm, '').replace(/^\s*[-*]\s+(\[[ xX]\]\s+)?/gm, '').replace(/[*`>]/g, '').replace(/\s+/g, ' ').trim()
}
