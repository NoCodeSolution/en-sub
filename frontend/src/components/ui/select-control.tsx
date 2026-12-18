import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { cn } from 'cn'

export interface VioletSelectOption {
  value: string
  label: string
}

interface VioletSelectProps {
  value: string
  options: readonly VioletSelectOption[]
  onChange: (value: string) => void
  ariaLabel?: string
  id?: string
  disabled?: boolean
  placeholder?: string
  className?: string
}

export function VioletSelect({
  value,
  options,
  onChange,
  ariaLabel,
  id,
  disabled = false,
  placeholder = 'Выберите…',
  className,
}: VioletSelectProps) {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const shellRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([])

  const selectedIndex = options.findIndex((option) => option.value === value)
  const currentLabel = selectedIndex >= 0 ? options[selectedIndex]?.label : undefined

  useEffect(() => {
    if (!open) {
      return
    }
    const handlePointerDown = (event: Event) => {
      if (event.target instanceof Node && !shellRef.current?.contains(event.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  const focusOption = (index: number) => {
    const clamped = Math.max(0, Math.min(options.length - 1, index))
    optionRefs.current[clamped]?.focus()
  }

  const openMenu = () => {
    if (disabled) {
      return
    }
    setOpen(true)
    requestAnimationFrame(() => {
      focusOption(selectedIndex >= 0 ? selectedIndex : 0)
    })
  }

  const closeMenu = (focusTrigger = false) => {
    setOpen(false)
    if (focusTrigger) {
      triggerRef.current?.focus()
    }
  }

  const choose = (optionValue: string) => {
    onChange(optionValue)
    closeMenu(true)
  }

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) {
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (!open) {
        openMenu()
      } else if (event.key === 'ArrowDown') {
        const active = optionRefs.current.indexOf(document.activeElement as HTMLButtonElement)
        focusOption(active + 1)
      } else if (event.key === 'ArrowUp') {
        const active = optionRefs.current.indexOf(document.activeElement as HTMLButtonElement)
        focusOption(active - 1)
      }
      return
    }
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      closeMenu(false)
    }
  }

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const activeIndex = optionRefs.current.indexOf(document.activeElement as HTMLButtonElement)
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      closeMenu(true)
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      focusOption(activeIndex + 1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      focusOption(activeIndex - 1)
    } else if (event.key === 'Home') {
      event.preventDefault()
      focusOption(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      focusOption(options.length - 1)
    } else if (event.key === 'Tab') {
      setOpen(false)
    }
  }

  return (
    <div className={cn('select-shell', open && 'is-open', className)} ref={shellRef}>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        className="select-trigger"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className="select-trigger__value">{currentLabel ?? placeholder}</span>
        <span className="select-trigger__chevron" aria-hidden="true" />
      </button>
      <div
        className="select-menu"
        role="listbox"
        id={menuId}
        aria-label={ariaLabel}
        onKeyDown={handleMenuKeyDown}
      >
        {options.map((option, index) => (
          <button
            key={option.value}
            ref={(el) => {
              optionRefs.current[index] = el
            }}
            type="button"
            className="select-option"
            role="option"
            aria-selected={option.value === value}
            tabIndex={-1}
            onClick={() => choose(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
