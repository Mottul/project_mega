import { describe, expect, it } from 'vitest'
import { MARK_AUF, MARK_ZU, snippetAlsHtml } from './snippet'

describe('snippetAlsHtml – Suchtreffer aus fremdem PDF-Text', () => {
  it('escapt HTML im PDF-Text, die eigene Markierung bleibt', () => {
    const roh = `…<img src=x onerror="api.shell()"> ${MARK_AUF}Gain${MARK_ZU} & <b>mehr</b>…`
    const html = snippetAlsHtml(roh)
    expect(html).not.toContain('<img')
    expect(html).not.toContain('<b>')
    expect(html).toContain('&lt;img src=x onerror=')
    expect(html).toContain('<mark>Gain</mark>')
    expect(html).toContain('&amp;')
  })

  it('ein „<mark>“ im PDF-Text wird nicht zur Markierung', () => {
    expect(snippetAlsHtml('<mark>falsch</mark>')).toBe('&lt;mark&gt;falsch&lt;/mark&gt;')
  })
})
