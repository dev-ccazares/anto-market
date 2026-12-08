import { describe, expect, it } from 'vitest'
import { customerLabel, hasCustomerName } from './labels'

describe('customer labels', () => {
  it('uses the table and the name the customer typed', () => {
    expect(customerLabel({ table: 2, customerName: 'Papi' })).toBe('Mesa 2 Papi')
    expect(customerLabel({ table: 1, name: 'Mami' })).toBe('Mesa 1 Mami')
    expect(customerLabel({ table: 3, customerName: 'Juan' })).toBe('Mesa 3 Juan')
  })

  it('uses only the table when no name was typed', () => {
    expect(customerLabel({ table: 4, customerName: '' })).toBe('Mesa 4')
    expect(customerLabel({ table: 5, name: '   ' })).toBe('Mesa 5')
    expect(customerLabel({ table: 6, customerName: 'Amiguito' })).toBe('Mesa 6')
    expect(customerLabel({ table: 7, customerName: 'amiguito' })).toBe('Mesa 7')
  })

  it('falls back gracefully for local orders without a table', () => {
    expect(customerLabel({ table: null, customerName: 'Papi' })).toBe('Papi')
    expect(customerLabel({ table: null, customerName: 'Amiguito' })).toBe('Un cliente')
  })

  it('detects real names', () => {
    expect(hasCustomerName('Papi')).toBe(true)
    expect(hasCustomerName(' Amiguito ')).toBe(false)
    expect(hasCustomerName(null)).toBe(false)
  })
})
