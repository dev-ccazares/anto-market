import { afterEach, expect, it, vi } from 'vitest'
import { shareStoreLink } from './share'

afterEach(() => vi.unstubAllGlobals())

function setup(share?: (data: ShareData) => Promise<void>) {
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { share, clipboard: { writeText } })
  vi.stubGlobal('window', {
    isSecureContext: true,
    location: { href: 'https://example.test/anto-market/?old=1' },
  })
  return writeText
}

const url = 'https://example.test/anto-market/?store=A7K2M9'

it('gives the native share sheet one link and leaves copying to the sheet', async () => {
  const share = vi.fn().mockResolvedValue(undefined)
  const writeText = setup(share)
  expect(await shareStoreLink('A7K2M9')).toBe('shared')
  expect(share.mock.calls).toEqual([[{ url }]])
  expect(writeText).not.toHaveBeenCalled()
})

it('does not start a second clipboard action when native sharing rejects', async () => {
  const writeText = setup(vi.fn().mockRejectedValue(new DOMException('Busy', 'InvalidStateError')))
  expect(await shareStoreLink('A7K2M9')).toBe('failed')
  expect(writeText).not.toHaveBeenCalled()
})

it('copies just the link once when native sharing is unavailable', async () => {
  const writeText = setup()
  expect(await shareStoreLink('A7K2M9')).toBe('copied')
  expect(writeText.mock.calls).toEqual([[url]])
})
