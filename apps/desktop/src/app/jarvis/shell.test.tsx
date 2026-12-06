import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { I18nProvider } from '@/i18n'
import * as profiles from '@/store/profile'

import { JarvisShell } from './shell'
import { $jarvisUi } from './store'

function renderShell(initialView: React.ComponentProps<typeof JarvisShell>['initialView'] = 'jarvis') {
  return render(
    <I18nProvider configClient={null} initialLocale="pl">
      <JarvisShell initialView={initialView} />
    </I18nProvider>
  )
}

afterEach(() => {
  cleanup()
})

describe('Agent CzesiekShell', () => {
  it('opens a fresh conversation in the active profile', () => {
    const start = vi.spyOn(profiles, 'newSessionInProfile').mockImplementation(() => {})
    renderShell('jarvis')
    fireEvent.click(screen.getByRole('button', { name: 'Nowa rozmowa' }))
    expect(start).toHaveBeenCalledWith(profiles.$activeGatewayProfile.get() || 'default')
    start.mockRestore()
  })

  it('renders the focused product navigation with 44px targets', () => {
    renderShell('jarvis')

    const navigation = screen.getByRole('navigation', { name: 'Główna nawigacja' })

    for (const label of [
      'Workspace',
      'Zadania',
      'Agenci',
      'Rozmowy',
      'Integracje',
      'Pamięć i mapa wiedzy',
      'Umiejętności',
      'Nauka AI',
      'Więcej funkcji'
    ]) {
      expect(within(navigation).getByRole('button', { name: label }).className).toContain('min-h-11')
    }

    expect(screen.queryByRole('menuitem')).toBeNull()

    expect(screen.getByRole('button', { name: 'Workspace' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('button', { name: 'Ustawienia' }).className).toContain('min-h-11')
    expect(screen.getByRole('button', { name: 'Profil' }).className).toContain('min-h-11')
  })

  it('moves through navigation by keyboard without leaving the nav group', () => {
    renderShell('jarvis')

    const jarvis = screen.getByRole('button', { name: 'Workspace' })
    jarvis.focus()
    fireEvent.keyDown(jarvis, { key: 'ArrowDown' })

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Zadania' }))

    fireEvent.keyDown(screen.getByRole('button', { name: 'Zadania' }), { key: 'End' })

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Profil' }))

    // Rows outside the primary destinations are reachable too (previously skipped).
    fireEvent.keyDown(screen.getByRole('button', { name: 'Integracje' }), { key: 'ArrowDown' })

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Pamięć i mapa wiedzy' }))

    // Search and New conversation are not rail rows: Home stays inside the keyboard loop.
    fireEvent.keyDown(screen.getByRole('button', { name: 'Zadania' }), { key: 'Home' })

    expect(document.activeElement).toBe(jarvis)
  })

  it('uses the real Agent Czesiek UI store and Agent CzesiekCore on the default Agent Czesiek screen', () => {
    $jarvisUi.set({
      activeTool: null,
      activity: [],
      sessionId: 's1',
      task: { id: 't1', phase: 'running' },
      voice: 'listening'
    })

    renderShell('jarvis')

    const core = screen.getByTestId('jarvis-core')
    expect(core.getAttribute('data-voice')).toBe('listening')
    expect(core.getAttribute('data-task')).toBe('running')
    expect(screen.getByRole('main').getAttribute('data-jarvis-view')).toBe('jarvis')
  })

  it('switches the active semantic view without remounting another store', () => {
    renderShell('jarvis')

    fireEvent.click(screen.getByRole('button', { name: 'Pamięć i mapa wiedzy' }))

    expect(screen.getByRole('button', { name: 'Pamięć i mapa wiedzy' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('main').getAttribute('data-jarvis-view')).toBe('starmap')

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Więcej funkcji' }), { button: 0, ctrlKey: false })
    fireEvent.click(screen.getByRole('menuitem', { name: screen.getAllByRole('menuitem')[0].textContent ?? '' }))

    expect(screen.getByRole('button', { name: 'Więcej funkcji' }).className).toContain('jarvis-nav-active')
  })

  it('does not nest a main landmark around runtime children that own their surface landmark', () => {
    render(
      <I18nProvider configClient={null} initialLocale="pl">
        <JarvisShell initialView="settings">
          <main data-testid="runtime-main">Settings surface</main>
        </JarvisShell>
      </I18nProvider>
    )

    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(screen.getByTestId('runtime-main')).toBe(screen.getByRole('main'))
  })

  it('keeps theme and language controls in settings rather than duplicating them in navigation', () => {
    renderShell()
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.getByRole('button', { name: 'Ustawienia' })).toBeTruthy()
  })
})
