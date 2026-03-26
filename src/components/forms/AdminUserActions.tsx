'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { toast } from '@/components/ui/Toaster'
import type { AccountStatus } from '@/types'

interface Props {
  userId: string
  currentStatus: AccountStatus
}

export function AdminUserActions({ userId, currentStatus }: Props) {
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function updateStatus(status: AccountStatus) {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast(data.error ?? 'Failed to update user', 'error')
        return
      }
      toast(`User ${status}`, 'success')
      router.refresh()
    } catch {
      toast('Something went wrong', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex items-center justify-end gap-2">
      {currentStatus !== 'active' && (
        <Button size="sm" variant="outline" onClick={() => updateStatus('active')} loading={loading}>
          Activate
        </Button>
      )}
      {currentStatus === 'active' && (
        <Button size="sm" variant="outline" onClick={() => updateStatus('suspended')} loading={loading}>
          Suspend
        </Button>
      )}
      {currentStatus !== 'banned' && (
        <Button size="sm" variant="destructive" onClick={() => updateStatus('banned')} loading={loading}>
          Ban
        </Button>
      )}
    </div>
  )
}
