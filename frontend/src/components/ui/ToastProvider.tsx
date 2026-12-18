import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from 'cn'
import { ToastContext } from './toast-context'

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('')
  const [show, setShow] = useState(false)
  const timerRef = useRef<number | null>(null)

  const notify = useCallback((nextMessage: string) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
    }
    setMessage(nextMessage)
    setShow(true)
    timerRef.current = window.setTimeout(() => {
      setShow(false)
      timerRef.current = null
    }, 2200)
  }, [])

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div className={cn('toast', show && message && 'show')} role="status" aria-live="polite">
        {message}
      </div>
    </ToastContext.Provider>
  )
}
