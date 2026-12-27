import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test.each([
  [200, 'The backend is reachable.'],
  [502, 'The backend is not reachable.'],
])('when /api/health answers %i it says: %s', async (status, message) => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status }))
  vi.stubGlobal('fetch', fetchMock)

  render(<App />)

  expect(await screen.findByText(message)).toBeDefined()
  expect(fetchMock).toHaveBeenCalledWith('/api/health')
})
