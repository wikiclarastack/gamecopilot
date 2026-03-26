'use client'

import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

interface Toast {
  id: string
  message: string
  type: 'success' | 'error' | 'info'
}

let toastListeners: ((toast: Toast) => void)[] = []

export function toast(message: string, type: Toast['type'] = 'info') {
  const t: Toast = { id: crypto.randomUUID(), message, type }
  toastListeners.forEach((fn) => fn(t))
}

export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([])

  useEffect(() => {
    const handler = (t: Toast) => {
      setToasts((prev) => [...prev, t])
      setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== t.id)), 4000)
    }
    toastListeners.push(handler)
    return () => { toastListeners = toastListeners.filter((fn) => fn !== handler) }
  }, [])

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            'flex items-center gap-3 rounded-lg border px-4 py-3 text-sm shadow-lg transition-all',
            t.type === 'success' && 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400',
            t.type === 'error' && 'border-destructive/20 bg-destructive/10 text-destructive',
            t.type === 'info' && 'border-border bg-card text-foreground'
          )}
        >
          {t.message}
        </div>
      ))}
    </div>
  )
}
