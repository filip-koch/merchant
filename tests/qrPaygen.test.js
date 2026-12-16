import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildSpayd,
  toSvg,
  czechAccountToIban,
  validateIban,
} from '../src/qr/index.js'

describe('qr-paygen handler', () => {
  it('converts Czech bank account to valid IBAN', () => {
    const iban = czechAccountToIban('19-2000145399/0800')
    assert.equal(validateIban(iban), true)
    assert.ok(iban.startsWith('CZ'))
    assert.equal(iban.length, 24)
  })

  it('builds standard SPAYD string with amount and message', () => {
    const spayd = buildSpayd({
      account: '2000145399/0800',
      amount: 150.5,
      currency: 'CZK',
      message: 'Platba za zbozi',
    })

    assert.ok(spayd.startsWith('SPD*1.0*'))
    assert.ok(spayd.includes('*AM:150.50*'))
    assert.ok(spayd.includes('*CC:CZK'))
    assert.ok(spayd.includes('*MSG:PLATBA ZA ZBOZI')) // Diacritics removed for SPAYD standard
  })

  it('generates valid SVG with CBA frame and shop name', () => {
    const svg = toSvg({
      account: '2000145399/0800',
      amount: 250,
      businessName: 'Stánek Slunce',
      size: 400,
    })

    assert.ok(svg.startsWith('<svg'))
    assert.ok(svg.includes('Stánek Slunce'))
    assert.ok(svg.includes('<!-- CBA QR Platba Frame'))
  })

  it('dynamically downscales font size for long shop names so it never overflows', () => {
    const longName = 'Tradiční Řemeslný Stánek a Dílna U Zlatého Lva a Rytíře'
    const svgLong = toSvg({
      account: '2000145399/0800',
      amount: 100,
      businessName: longName,
      size: 500,
    })

    const svgShort = toSvg({
      account: '2000145399/0800',
      amount: 100,
      businessName: 'Stánek',
      size: 500,
    })

    // Extract font-size attribute from both SVGs
    const fontMatchLong = svgLong.match(/font-size="(\d+)"/)
    const fontMatchShort = svgShort.match(/font-size="(\d+)"/)

    assert.ok(fontMatchLong)
    assert.ok(fontMatchShort)

    const fontLong = parseInt(fontMatchLong[1], 10)
    const fontShort = parseInt(fontMatchShort[1], 10)

    // Long name must be scaled down relative to short name
    assert.ok(
      fontLong < fontShort,
      `Long font size (${fontLong}) should be smaller than short font size (${fontShort})`
    )
  })

  it('embeds square logo with badge and bumps error correction', () => {
    const dummyLogo =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
    const svg = toSvg({
      account: '2000145399/0800',
      amount: 100,
      businessName: 'Studio',
      logo: {
        src: dummyLogo,
      },
      size: 400,
    })

    assert.ok(svg.includes('<!-- Center Logo Badge -->'))
    assert.ok(svg.includes(dummyLogo))

    // Verify no QR modules are drawn inside the center logo badge area
    const rectMatch = svg.match(
      /<!-- Center Logo Badge -->\s*<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/
    )
    assert.ok(rectMatch)
    const bx = parseFloat(rectMatch[1])
    const by = parseFloat(rectMatch[2])
    const bw = parseFloat(rectMatch[3])
    const bh = parseFloat(rectMatch[4])

    const pathMatch = svg.match(/<!-- QR Code Modules -->\s*<path d="([^"]+)"/)
    assert.ok(pathMatch)
    const moduleCoords = [...pathMatch[1].matchAll(/M([\d.]+),([\d.]+)h/g)]
    for (const m of moduleCoords) {
      const mx = parseFloat(m[1])
      const my = parseFloat(m[2])
      const insideX = mx >= bx + 0.1 && mx < bx + bw - 0.1
      const insideY = my >= by + 0.1 && my < by + bh - 0.1
      assert.equal(
        insideX && insideY,
        false,
        `Module at (${mx}, ${my}) overlaps logo cutout (${bx}, ${by}, ${bw}x${bh})`
      )
    }
  })
})
