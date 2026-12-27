import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../docs/.vitepress/theme/ScreenshotShowcase.vue', import.meta.url), 'utf8')

test('all gallery entry points share one moving selection, caption and screenshot', () => {
  assert.match(source, /class="gallery-tabs"[^>]*'--active': active/)
  assert.match(source, /\.gallery-tabs::before\s*\{[^}]*translateX\([^;}]*var\(--active\)/)
  assert.match(source, /:key="active">{{ shots\[active\]\.caption }}/)
  assert.match(source, /:data-position="position\(i\)"/)
  assert.match(source, /outgoing: previous === i/)
  assert.match(source, /\.gallery-panel\.outgoing \{ z-index: 1; \}/)
  assert.match(source, /\.gallery-panel:not\(\[data-position=center\]\)::after \{ opacity:/)
  assert.doesNotMatch(source, /\.gallery-panel:not\(\[data-position=center\]\) \{[^}]*opacity:/)
})

test('gallery motion is opt-in and keeps the no-motion dialog and controls fully visible', () => {
  const [base, motion] = source.split('@media (prefers-reduced-motion: no-preference)')
  assert.doesNotMatch(base, /\b(?:animation:|transition:[^;}]*\b(?:transform|height|scale)\b)/)
  assert.match(motion, /\.gallery-tabs::before\s*\{[^}]*transition: transform/)
  assert.match(motion, /\.gallery-panel\s*\{[^}]*transition: transform/)
  assert.match(motion, /\.gallery-reel\s*\{[^}]*transition: height/)
  assert.match(motion, /dialog\[open\][^{]*\{ opacity: 1;/)
})
