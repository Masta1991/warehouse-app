'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import OrderCard from './OrderCard'

type OrderItem = {
  id: string
  raw_text: string
  quantity: number
  photo_url: string | null
  link_url: string | null
  is_checked: boolean
}

type Order = {
  id: string
  project_name: string
  status: string
  created_at: string
  order_items: OrderItem[]
}

type RealtimeOrdersPayload = {
  new: {
    id: string
    project_name: string
    status: string
    created_at: string
  }
}

type RealtimeItemsPayload = {
  new: {
    id: string
    order_id: string
    raw_text: string
    quantity: number
    photo_url: string | null
    link_url: string | null
    is_checked: boolean
  }
}

export default function OrderList({
  initialOrders,
}: {
  initialOrders: Order[]
}) {
  const [orders, setOrders] = useState<Order[]>(initialOrders)
  const [isConnected, setIsConnected] = useState(false)

  useEffect(() => {
    const supabase = createClient()

    const channel = supabase
      .channel('magazynier-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        (payload) => {
          const p = payload as unknown as RealtimeOrdersPayload & { eventType: string }

          if (p.eventType === 'INSERT') {
            // Nowe zamówienie — dodaj na koniec listy (FIFO: najstarsze na górze)
            // Supabase nie zwróci zagnieżdżonych order_items w real-time,
            // więc pobieramy je oddzielnie
            supabase
              .from('order_items')
              .select('*')
              .eq('order_id', p.new.id)
              .then(({ data }) => {
                const newOrder: Order = {
                  ...p.new,
                  order_items: data ?? [],
                }
                setOrders((prev) => [...prev, newOrder])
              })
            return
          }

          if (p.eventType === 'UPDATE') {
            setOrders((prev) =>
              prev.map((o) =>
                o.id === p.new.id ? { ...o, status: p.new.status } : o
              )
            )
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'order_items' },
        (payload) => {
          const p = payload as unknown as RealtimeItemsPayload
          setOrders((prev) =>
            prev.map((order) => ({
              ...order,
              order_items: order.order_items.map((item) =>
                item.id === p.new.id ? { ...item, ...p.new } : item
              ),
            }))
          )
        }
      )
      .subscribe((status) => {
        setIsConnected(status === 'SUBSCRIBED')
      })

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  function handleOrderUpdate(updated: Order) {
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
  }

  const activeOrders = orders.filter((o) => o.status !== 'odebrane')
  const receivedOrders = orders.filter((o) => o.status === 'odebrane')

  return (
    <div>
      {/* ─── Live indicator ─── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          marginBottom: 16,
        }}
      >
        <div
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            backgroundColor: isConnected ? 'var(--color-success)' : 'var(--color-hairline)',
            transition: 'background-color 0.3s',
            boxShadow: isConnected ? '0 0 0 2px rgba(22,163,74,0.2)' : 'none',
          }}
        />
        <span style={{ fontSize: '0.75rem', color: 'var(--color-ink-muted)' }}>
          {isConnected ? 'Synchronizacja na żywo' : 'Łączenie…'}
        </span>
      </div>

      {/* ─── Active orders ─── */}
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
        Do realizacji ({activeOrders.length})
      </p>

      {activeOrders.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '56px 0',
            color: 'var(--color-ink-muted)',
          }}
        >
          <svg
            width="48"
            height="48"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ marginBottom: 16, opacity: 0.4 }}
          >
            <path d="M9 11l3 3 8-8" />
            <path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" />
          </svg>
          <p style={{ fontSize: '0.9375rem' }}>Brak aktywnych zamówień</p>
          <p style={{ fontSize: '0.8125rem', marginTop: 4 }}>
            Wszystkie zamówienia zostały zrealizowane
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {activeOrders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              onUpdate={handleOrderUpdate}
            />
          ))}
        </div>
      )}

      {/* ─── Received orders (collapsed section) ─── */}
      {receivedOrders.length > 0 && (
        <div style={{ marginTop: 36 }}>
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
            Odebrane ({receivedOrders.length})
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {receivedOrders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                onUpdate={handleOrderUpdate}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
