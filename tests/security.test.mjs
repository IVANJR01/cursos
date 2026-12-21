import assert from 'node:assert/strict'
import test from 'node:test'
import { checkoutUnlocked } from '../src/lib/checkout.ts'
import { csvCell, whatsappHref } from '../src/lib/csv.ts'
import { renderSafeMarkdown, safeHttpUrl, videoEmbedUrl } from '../src/lib/safeContent.ts'
test('checkout stays locked without a positive price', () => {
  assert.equal(checkoutUnlocked(true, 0), false)
  assert.equal(checkoutUnlocked(true, -100), false)
  assert.equal(checkoutUnlocked(false, 19900), false)
  assert.equal(checkoutUnlocked(true, 19900), true)
})

test('only http and https URLs are accepted', () => {
  assert.equal(safeHttpUrl('javascript:alert(1)'), null)
  assert.equal(safeHttpUrl('https://example.com/aula'), 'https://example.com/aula')
  assert.equal(videoEmbedUrl('https://evil.example/watch?v=abc123'), null)
  assert.match(videoEmbedUrl('https://www.youtube.com/watch?v=abcdefghijk') ?? '', /youtube\.com\/embed\/abcdefghijk/)
})

test('markdown escapes HTML and keeps safe links', () => {
  const html = renderSafeMarkdown('<img src=x onerror=alert(1)> **ok** [site](https://example.com)')
  assert.equal(html.includes('<img'), false)
  assert.equal(html.includes('<strong>ok</strong>'), true)
  assert.equal(html.includes('href="https://example.com/"'), true)
})

test('csv cells neutralize spreadsheet formulas', () => {
  assert.equal(csvCell('=1+1'), "'=1+1")
  assert.equal(csvCell('+cmd'), "'+cmd")
  assert.equal(csvCell('Maria'), 'Maria')
})

test('whatsapp links stay closed without a valid number', () => {
  assert.equal(whatsappHref('', 'oi'), null)
  assert.equal(whatsappHref('123', 'oi'), null)
  assert.match(whatsappHref('85999999999', 'oi') ?? '', /^https:\/\/wa\.me\/5585999999999\?text=oi$/)
})
