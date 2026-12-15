/**
 * The desktop's session owner boundary is exercised through the real chat
 * surface and backend. This intentionally submits one turn through the
 * visible composer, then verifies the result belongs to that session rather
 * than merely checking that the shell booted.
 */
import { setupMockBackend, waitForAppReady } from './fixtures'
import { expect, test } from './test'

test('a submitted turn remains attached to its originating session', async () => {
  const fixture = await setupMockBackend()

  try {
    await waitForAppReady(fixture)
    const composer = fixture.page.locator('[contenteditable="true"]').first()
    await composer.waitFor({ state: 'visible' })
    await composer.click()
    await composer.type('owner-boundary smoke test')
    await fixture.page.keyboard.press('Enter')

    // The sidebar title also contains the prompt. Only the active transcript
    // can prove that the user message and its reply arrived together.
    const transcript = fixture.page.locator('[data-chat-transcript-frame]')
    await expect(transcript.getByText('owner-boundary smoke test', { exact: true })).toBeVisible({ timeout: 15_000 })
    await expect(transcript.getByText(/Hello from the mock inference server/)).toBeVisible({ timeout: 60_000 })
  } finally {
    await fixture.cleanup()
  }
})
