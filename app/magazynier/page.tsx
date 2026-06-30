import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import LogoutButton from '@/components/LogoutButton'
import OrderList from '@/components/magazynier/OrderList'

export const metadata = {
  title: 'Panel Magazyniera – MagazynierApp',
}

export default async function MagazynierPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('users')
    .select('full_name')
    .eq('id', user.id)
    .single()

  // FIFO – najstarsze zamówienia na górze
  const { data: orders } = await supabase
    .from('orders')
    .select(
      `
      id,
      project_name,
      status,
      created_at,
      order_items (
        id,
        raw_text,
        quantity,
        photo_url,
        link_url,
        is_checked
      )
    `
    )
    .neq('status', 'odebrane')
    .order('created_at', { ascending: true })

  // Pobierz odebrane osobno (na dole listy)
  const { data: receivedOrders } = await supabase
    .from('orders')
    .select(
      `
      id,
      project_name,
      status,
      created_at,
      order_items (
        id,
        raw_text,
        quantity,
        photo_url,
        link_url,
        is_checked
      )
    `
    )
    .eq('status', 'odebrane')
    .order('created_at', { ascending: false })
    .limit(20)

  const firstName = profile?.full_name?.split(' ')[0] ?? 'Magazynierze'
  const allOrders = [...(orders ?? []), ...(receivedOrders ?? [])]

  return (
    <main
      style={{ minHeight: '100dvh', backgroundColor: 'var(--color-canvas)', paddingBottom: 40 }}
    >
      {/* ─── Nagłówek ─── */}
      <header
        style={{
          backgroundColor: 'var(--color-ink)',
          padding: '0 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: 60,
          position: 'sticky',
          top: 0,
          zIndex: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="white"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
            <path d="m3.3 7 8.7 5 8.7-5" />
            <path d="M12 22V12" />
          </svg>
          <span
            style={{
              color: 'white',
              fontWeight: 700,
              fontSize: '1rem',
              letterSpacing: '-0.01em',
            }}
          >
            MagazynierApp
          </span>
        </div>
        <LogoutButton variant="ghost" />
      </header>

      <div style={{ padding: '28px 16px 0' }}>
        {/* ─── Powitanie ─── */}
        <div style={{ marginBottom: 28 }}>
          <h1
            style={{
              fontSize: '1.375rem',
              fontWeight: 700,
              letterSpacing: '-0.02em',
              marginBottom: 2,
            }}
          >
            Cześć, {firstName} 👷
          </h1>
          <p style={{ color: 'var(--color-ink-muted)', fontSize: '0.9375rem' }}>
            Lista zamówień do realizacji
          </p>
        </div>

        {/* ─── Lista zamówień (Client Component z Real-time) ─── */}
        <OrderList initialOrders={allOrders} />
      </div>
    </main>
  )
}
