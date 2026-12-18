// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { VioletSelect } from './select-control'

const OPTIONS = [
  { value: 'bottom', label: 'Снизу' },
  { value: 'top', label: 'Сверху' },
]

describe('VioletSelect', () => {
  afterEach(() => {
    cleanup()
  })

  it('opens on click, selects an option and closes with focus on trigger', () => {
    const onChange = vi.fn()
    render(<VioletSelect ariaLabel="Положение" value="bottom" options={OPTIONS} onChange={onChange} />)

    const trigger = screen.getByRole('combobox', { name: 'Положение' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.closest('.select-shell')?.classList.contains('is-open')).toBe(true)

    fireEvent.click(screen.getByRole('option', { name: 'Сверху' }))
    expect(onChange).toHaveBeenCalledWith('top')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(trigger)
  })

  it('opens with keyboard ArrowDown and closes on Escape', () => {
    const onChange = vi.fn()
    render(<VioletSelect ariaLabel="Язык" value="bottom" options={OPTIONS} onChange={onChange} />)

    const trigger = screen.getByRole('combobox', { name: 'Язык' })
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    expect(trigger.getAttribute('aria-expanded')).toBe('true')

    const listbox = screen.getByRole('listbox')
    fireEvent.keyDown(listbox, { key: 'Escape' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(onChange).not.toHaveBeenCalled()
  })
})
