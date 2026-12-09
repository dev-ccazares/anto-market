import { describe, expect, it } from 'vitest'
import { genderCopy } from './gender'

describe('genderCopy', () => {
  it('uses feminine words for the girl theme', () => {
    expect(genderCopy('girl')).toEqual({ welcome: 'Bienvenida', our: 'Nuestra' })
  })

  it('uses masculine words for the boy theme', () => {
    expect(genderCopy('boy')).toEqual({ welcome: 'Bienvenido', our: 'Nuestro' })
  })

  it('falls back to feminine words before a theme is chosen', () => {
    expect(genderCopy(null)).toEqual({ welcome: 'Bienvenida', our: 'Nuestra' })
  })
})
