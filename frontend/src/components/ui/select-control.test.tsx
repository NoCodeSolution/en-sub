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

  it('labels combobox and listbox by visible label via aria-labelledby when labelId is given', () => {
    render(
      <div>
        <label id="positionLabel" htmlFor="positionSelect">
          Position
        </label>
        <VioletSelect
          id="positionSelect"
          labelId="positionLabel"
          ariaLabel="Положение субтитров"
          value="bottom"
          options={OPTIONS}
          onChange={vi.fn()}
        />
      </div>,
    )

    const trigger = screen.getByRole('combobox', { name: 'Position' })
    expect(trigger.getAttribute('aria-labelledby')).toBe('positionLabel')
    expect(trigger.hasAttribute('aria-label')).toBe(false)

    fireEvent.click(trigger)
    const listbox = screen.getByRole('listbox')
    expect(listbox.getAttribute('aria-labelledby')).toBe('positionLabel')
    expect(listbox.hasAttribute('aria-label')).toBe(false)
  })

  it('selects option on Enter keydown and returns focus to trigger', () => {
    const onChange = vi.fn()
    render(<VioletSelect ariaLabel="Положение" value="bottom" options={OPTIONS} onChange={onChange} />)

    const trigger = screen.getByRole('combobox', { name: 'Положение' })
    fireEvent.click(trigger)

    const option = screen.getByRole('option', { name: 'Сверху' })
    option.focus()
    fireEvent.keyDown(option, { key: 'Enter' })

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith('top')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(trigger)
  })

  it('closes menu on pointerdown outside the component', () => {
    render(
      <div>
        <VioletSelect ariaLabel="Положение" value="bottom" options={OPTIONS} onChange={vi.fn()} />
        <div data-testid="outside">Outside</div>
      </div>,
    )

    const trigger = screen.getByRole('combobox', { name: 'Положение' })
    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')

    fireEvent.pointerDown(screen.getByTestId('outside'))
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('closes menu and restores trigger focus on Escape sent to focused option', () => {
    const onChange = vi.fn()
    render(<VioletSelect ariaLabel="Положение" value="bottom" options={OPTIONS} onChange={onChange} />)

    const trigger = screen.getByRole('combobox', { name: 'Положение' })
    fireEvent.click(trigger)

    const option = screen.getByRole('option', { name: 'Сверху' })
    option.focus()
    expect(document.activeElement).toBe(option)

    fireEvent.keyDown(option, { key: 'Escape' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(trigger)
    expect(onChange).not.toHaveBeenCalled()
  })
})
