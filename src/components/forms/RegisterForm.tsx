'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Card, CardContent } from '@/components/ui/Card'
import { toast } from '@/components/ui/Toaster'
import Link from 'next/link'

export function RegisterForm() {
  const [form, setForm] = useState({ email: '', username: '', displayName: '', password: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  function set(field: string) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [field]: e.target.value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setErrors({})
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) {
        if (data.details) setErrors({ form: data.details })
        else setErrors({ form: data.error ?? 'Registration failed' })
        return
      }
      toast('Account created! Please sign in.', 'success')
      router.push('/login')
    } catch {
      setErrors({ form: 'Something went wrong' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input label="Display Name" id="displayName" value={form.displayName} onChange={set('displayName')} placeholder="John Doe" required maxLength={50} />
          <Input label="Username" id="username" value={form.username} onChange={set('username')} placeholder="johndoe" required minLength={3} maxLength={30} />
          <Input label="Email" type="email" id="email" autoComplete="email" value={form.email} onChange={set('email')} placeholder="you@studio.com" required />
          <Input label="Password" type="password" id="password" autoComplete="new-password" value={form.password} onChange={set('password')} placeholder="••••••••" required minLength={8} />
          {errors.form && <p className="text-xs text-destructive">{errors.form}</p>}
          <Button type="submit" loading={loading} className="w-full">Create Account</Button>
        </form>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Already have an account?{' '}
          <Link href="/login" className="text-primary hover:underline">Sign in</Link>
        </p>
      </CardContent>
    </Card>
  )
}
