import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import LogoutButton from '@/components/LogoutButton'

type OrderStatus = 'nowe' | 'w_trakcie' | 'gotowe' | 'odebrane'

const STATUS_LABELS: Record<OrderStatus, string> = {
  nowe: 'Nowe',
  w_trakcie: 'W trakcie',
  gotowe: 'Gotowe',
  odebrane: 'Odebrane',
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`badge badge-${status}`}>
      {STATUS_LABELS[status as OrderStatus] ?? status}
    </span>
  )
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('pl-PL', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export const metadata = {
  title: 'Panel Pracownika – MagazynierApp',
}

export default async function PracownikPage() {
  const supabase = await createClient()

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError) console.error('[pracownik] auth error:', authError)
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('users')
    .select('full_name')
    .eq('id', user.id)
    .single()

  const { data: orders } = await supabase
    .from('orders')
    .select('id, project_name, status, created_at, order_items(id)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  const firstName = profile?.full_name?.split(' ')[0] ?? 'Pracowniku'

  return (
    <main style={{ minHeight: '100dvh', backgroundColor: 'var(--color-canvas)', paddingBottom: 40 }}>

      {/* ── Nagłówek ── */}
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
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/>
            <path d="m3.3 7 8.7 5 8.7-5"/>
            <path d="M12 22V12"/>
          </svg>
          <span style={{ color: 'white', fontWeight: 700, fontSize: '1rem', letterSpacing: '-0.01em' }}>
            MagazynierApp
          </span>
        </div>
        <LogoutButton variant="ghost" />
      </header>

      <div style={{ padding: '28px 16px 0' }}>

        {/* ── Powitanie ── */}
        <div style={{ marginBottom: 28 }}>
          <h1 style={{ fontSize: '1.375rem', fontWeight: 700, letterSpacing: '-0.02em', marginBottom: 2 }}>
            Cześć, {firstName} 👷
          </h1>
          <p style={{ color: 'var(--color-ink-muted)', fontSize: '0.9375rem' }}>
            Co dziś potrzebujesz?
          </p>
        </div>

        {/* ── CTA – Nowe zamówienie ── */}
        <Link href="/pracownik/nowe-zamowienie" style={{ textDecoration: 'none', display: 'block', marginBottom: 36 }}>
          <div
            id="btn-nowe-zamowienie"
            style={{
              backgroundColor: 'var(--color-ink)',
              borderRadius: 'var(--radius-xl)',
              padding: '20px 24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              transition: 'opacity 0.15s',
            }}
          >
            <div>
              <p style={{ color: 'white', fontWeight: 700, fontSize: '1.0625rem', marginBottom: 2 }}>
                Nowe zamówienie
              </p>
              <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.8125rem' }}>
                Zgłoś zapotrzebowanie na materiały
              </p>
            </div>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: '50%',
                backgroundColor: 'rgba(255,255,255,0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round">
                <line x1="12" y1="5" x2="12" y2="19"/>
                <line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
            </div>
          </div>
        </Link>

        {/* ── Historia zamówień ── */}
        <p
          style={{
            fontSize: '0.75rem',
            fontWeight: 600,
            color: 'var(--color-ink-muted)',
            textTransform: 'uppercase',
            letterSpacing: '0.07em',
            marginBottom: 12,
          }}
        >
          Historia zamówień ({orders?.length ?? 0})
        </p>

        {(!orders || orders.length === 0) ? (
          <div
            style={{
              textAlign: 'center',
              padding: '56px 0',
              color: 'var(--color-ink-muted)',
            }}
          >
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: 16, opacity: 0.4 }}>
              <path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>
            </svg>
            <p style={{ fontSize: '0.9375rem' }}>Brak zamówień</p>
            <p style={{ fontSize: '0.8125rem', marginTop: 4 }}>Złóż swoje pierwsze zamówienie powyżej</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {orders.map((order) => {
              const itemCount = Array.isArray(order.order_items) ? order.order_items.length : 0
              return (
                <div
                  key={order.id}
                  className="card"
                  style={{
                    padding: '14px 18px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    borderLeft: '3px solid var(--color-hairline)',
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p
                      style={{
                        fontWeight: 600,
                        fontSize: '0.9375rem',
                        marginBottom: 3,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {order.project_name}
                    </p>
                    <p style={{ fontSize: '0.8125rem', color: 'var(--color-ink-muted)' }}>
                      {itemCount} {itemCount === 1 ? 'pozycja' : itemCount < 5 ? 'pozycje' : 'pozycji'}
                      &nbsp;·&nbsp;
                      {formatDate(order.created_at)}
                    </p>
                  </div>
                  <StatusBadge status={order.status} />
                </div>
              )
            })}
          </div>
        )}
      </div>
    </main>
  )
}
