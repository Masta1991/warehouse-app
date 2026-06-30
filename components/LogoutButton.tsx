'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { createClient } from '@/lib/supabase/client'

interface LogoutButtonProps {
  variant?: 'default' | 'ghost'
}

export default function LogoutButton({ variant = 'default' }: LogoutButtonProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  function handleLogout() {
    startTransition(async () => {
      const supabase = createClient()
      await supabase.auth.signOut()
      router.push('/login')
      router.refresh()
    })
  }

  if (variant === 'ghost') {
    return (
      <button
        id="btn-logout"
        onClick={handleLogout}
        disabled={isPending}
        style={{
          background: 'none',
          border: '1px solid rgba(255,255,255,0.25)',
          color: 'rgba(255,255,255,0.9)',
          fontSize: '0.8125rem',
          fontWeight: 500,
          cursor: isPending ? 'not-allowed' : 'pointer',
          padding: '7px 14px',
          borderRadius: 'var(--radius-md)',
          fontFamily: 'inherit',
          opacity: isPending ? 0.6 : 1,
          transition: 'opacity 0.15s',
          minHeight: 36,
        }}
      >
        {isPending ? '...' : 'Wyloguj'}
      </button>
    )
  }

  return (
    <button
      id="btn-logout"
      className="btn btn-secondary"
      onClick={handleLogout}
      disabled={isPending}
      style={{ minWidth: 160 }}
    >
      {isPending ? 'Wylogowywanie…' : 'Wyloguj się'}
    </button>
  )
}
