import { describe, expect, it } from 'vitest'
import { renderMarkdown, stripMarkdown } from './markdown'
import { normalize } from './text'

describe('renderMarkdown', () => {
  it('escapează HTML (fără XSS)', () => {
    const h = renderMarkdown('<img src=x onerror=alert(1)>')
    expect(h).not.toContain('<img')
    expect(h).toContain('&lt;img')
  })
  it('titluri, bold, italic, cod', () => {
    expect(renderMarkdown('# Idei')).toBe('<h1>Idei</h1>')
    expect(renderMarkdown('**tare** și *subtil* `x`')).toBe('<p><strong>tare</strong> și <em>subtil</em> <code>x</code></p>')
  })
  it('liste și bife', () => {
    const h = renderMarkdown('- a\n- [x] b\n\n1. unu\n2. doi')
    expect(h).toContain('<ul><li>a</li><li class="task done">')
    expect(h).toContain('<ol><li>unu</li><li>doi</li></ol>')
  })
  it('linkuri doar http(s)', () => {
    expect(renderMarkdown('[site](https://kuma.ro)')).toContain('href="https://kuma.ro"')
    expect(renderMarkdown('[rău](javascript:alert(1))')).not.toContain('href')
  })
  it('stripMarkdown', () => expect(stripMarkdown('# Titlu\n- [ ] **bold**')).toBe('Titlu bold'))
})

describe('normalize', () => {
  it('fără diacritice și litere mici', () => expect(normalize('  Șterge   NOTIȚA ')).toBe('sterge notita'))
})
