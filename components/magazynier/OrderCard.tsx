'use client'

import { showToast } from '@/components/Toast'

import { useState, useTransition } from 'react'
import {
  toggleItemCheck,
  markOrderDone,
  markOrderInProgress,
  markOrderReceived,
} from '@/lib/actions/magazynier'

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

type OrderStatus = 'nowe' | 'w_trakcie' | 'gotowe' | 'odebrane'

const STATUS_LABELS: Record<OrderStatus, string> = {
  nowe: 'Nowe',
  w_trakcie: 'W trakcie',
  gotowe: 'Gotowe',
  odebrane: 'Odebrane',
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('pl-PL', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`badge badge-${status}`}>
      {STATUS_LABELS[status as OrderStatus] ?? status}
    </span>
  )
}

function ProgressBar({ checked, total }: { checked: number; total: number }) {
  const pct = total === 0 ? 0 : Math.round((checked / total) * 100)
  return (
    <div style={{ marginTop: 10, marginBottom: 2 }}>
      <div
        style={{
          height: 4,
          borderRadius: 999,
          backgroundColor: 'var(--color-hairline)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${pct}%`,
            backgroundColor: pct === 100 ? 'var(--color-success)' : 'var(--color-accent)',
            borderRadius: 999,
            transition: 'width 0.3s ease',
          }}
        />
      </div>
      <p style={{ fontSize: '0.75rem', color: 'var(--color-ink-muted)', marginTop: 4 }}>
        {checked}/{total} pozycji skompletowanych
      </p>
    </div>
  )
}

export default function OrderCard({
  order: initialOrder,
  onUpdate,
}: {
  order: Order
  onUpdate: (updated: Order) => void
}) {
  const [order, setOrder] = useState(initialOrder)
  const [isExpanded, setIsExpanded] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [actionError, setActionError] = useState<string | null>(null)

  const checkedCount = order.order_items.filter((i) => i.is_checked).length
  const totalCount = order.order_items.length

  function handleToggle(itemId: string, currentChecked: boolean) {
    // Optimistic update
    const newItems = order.order_items.map((item) =>
      item.id === itemId ? { ...item, is_checked: !currentChecked } : item
    )
    const updated = { ...order, order_items: newItems }
    setOrder(updated)
    onUpdate(updated)

    startTransition(async () => {
      const { error } = await toggleItemCheck(itemId, !currentChecked)
      if (error) {
        setOrder(order)
        setActionError(error)
        showToast('Błąd aktualizacji pozycji', 'error')
      }
    })
  }

  function handleStatusChange(newStatus: 'w_trakcie' | 'gotowe' | 'odebrane') {
    const prevStatus = order.status
    const updated = { ...order, status: newStatus }
    setOrder(updated)
    onUpdate(updated)
    setActionError(null)

    const action =
      newStatus === 'gotowe'
        ? markOrderDone
        : newStatus === 'odebrane'
        ? markOrderReceived
        : markOrderInProgress

    startTransition(async () => {
      const { error } = await action(order.id)
      if (error) {
        setOrder({ ...order, status: prevStatus })
        setActionError(error)
        showToast('Błąd zapisu statusu', 'error')
      } else {
        const label = newStatus === 'gotowe' ? 'Zamówienie oznaczone jako gotowe ✓' : newStatus === 'odebrane' ? 'Zamówienie odebrane ✓' : 'Zamówienie rozpoczęte'
        showToast(label)
      }
    })
  }

  const borderColor =
    order.status === 'gotowe'
      ? 'var(--color-success)'
      : order.status === 'w_trakcie'
      ? 'var(--color-warning)'
      : order.status === 'odebrane'
      ? 'var(--color-hairline)'
      : 'var(--color-ink)'

  return (
    <div
      className="card"
      style={{
        padding: 0,
        overflow: 'hidden',
        borderLeft: `3px solid ${borderColor}`,
        opacity: order.status === 'odebrane' ? 0.6 : 1,
        transition: 'opacity 0.2s',
      }}
    >
      {/* ─── Header – always visible ─── */}
      <button
        id={`order-card-${order.id}`}
        onClick={() => setIsExpanded((v) => !v)}
        style={{
          width: '100%',
          padding: '14px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          textAlign: 'left',
          fontFamily: 'inherit',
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
              color: 'var(--color-ink)',
            }}
          >
            {order.project_name}
          </p>
          <p style={{ fontSize: '0.8125rem', color: 'var(--color-ink-muted)' }}>
            {totalCount}{' '}
            {totalCount === 1 ? 'pozycja' : totalCount < 5 ? 'pozycje' : 'pozycji'}
            &nbsp;·&nbsp;
            {formatDate(order.created_at)}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          <StatusBadge status={order.status} />
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--color-ink-muted)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.2s ease',
              flexShrink: 0,
            }}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </div>
      </button>

      {/* ─── Expanded content ─── */}
      {isExpanded && (
        <div
          style={{
            borderTop: '1px solid var(--color-hairline)',
            padding: '16px 18px 20px',
          }}
        >
          {/* Progress bar */}
          {order.status !== 'odebrane' && (
            <ProgressBar checked={checkedCount} total={totalCount} />
          )}

          {/* Error message */}
          {actionError && (
            <p
              style={{
                fontSize: '0.8125rem',
                color: 'var(--color-danger)',
                marginTop: 8,
                marginBottom: 4,
              }}
            >
              Błąd: {actionError}
            </p>
          )}

          {/* Items list */}
          <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {order.order_items.map((item) => (
              <label
                key={item.id}
                htmlFor={`item-${item.id}`}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 12,
                  cursor:
                    order.status === 'gotowe' || order.status === 'odebrane'
                      ? 'default'
                      : 'pointer',
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: item.is_checked
                    ? 'rgba(22,163,74,0.06)'
                    : 'var(--color-canvas)',
                  border: `1px solid ${item.is_checked ? 'rgba(22,163,74,0.2)' : 'var(--color-hairline)'}`,
                  transition: 'background-color 0.15s, border-color 0.15s',
                }}
              >
                {/* Checkbox */}
                <div style={{ paddingTop: 2 }}>
                  <input
                    type="checkbox"
                    id={`item-${item.id}`}
                    checked={item.is_checked}
                    disabled={
                      isPending ||
                      order.status === 'gotowe' ||
                      order.status === 'odebrane'
                    }
                    onChange={() => handleToggle(item.id, item.is_checked)}
                    style={{
                      width: 18,
                      height: 18,
                      accentColor: 'var(--color-success)',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  />
                </div>

                {/* Text */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p
                    style={{
                      fontSize: '0.9375rem',
                      fontWeight: 500,
                      color: 'var(--color-ink)',
                      textDecoration: item.is_checked ? 'line-through' : 'none',
                      opacity: item.is_checked ? 0.5 : 1,
                      transition: 'opacity 0.15s',
                      marginBottom: item.quantity > 0 ? 2 : 0,
                    }}
                  >
                    {item.raw_text}
                  </p>
                  {item.quantity > 0 && (
                    <p style={{ fontSize: '0.8125rem', color: 'var(--color-ink-muted)' }}>
                      Ilość: <strong>{item.quantity}</strong>
                    </p>
                  )}
                  {item.link_url && (
                    <a
                      href={item.link_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        fontSize: '0.8125rem',
                        color: 'var(--color-accent)',
                        textDecoration: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        marginTop: 4,
                      }}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                        <polyline points="15 3 21 3 21 9" />
                        <line x1="10" y1="14" x2="21" y2="3" />
                      </svg>
                      Otwórz link
                    </a>
                  )}
                </div>

                {/* Photo thumbnail */}
                {item.photo_url && (
                  <a
                    href={item.photo_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    style={{ flexShrink: 0 }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.photo_url}
                      alt="Zdjęcie materiału"
                      style={{
                        width: 48,
                        height: 48,
                        objectFit: 'cover',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--color-hairline)',
                      }}
                    />
                  </a>
                )}
              </label>
            ))}
          </div>

          {/* ─── Action buttons ─── */}
          <div style={{ marginTop: 18, display: 'flex', gap: 8 }}>
            {order.status === 'nowe' && (
              <button
                id={`btn-start-${order.id}`}
                className="btn btn-secondary"
                style={{ flex: 1, fontSize: '0.875rem' }}
                disabled={isPending}
                onClick={() => handleStatusChange('w_trakcie')}
              >
                Rozpocznij
              </button>
            )}

            {(order.status === 'nowe' || order.status === 'w_trakcie') && (
              <button
                id={`btn-done-${order.id}`}
                className="btn btn-primary"
                style={{ flex: 1, fontSize: '0.875rem' }}
                disabled={isPending}
                onClick={() => handleStatusChange('gotowe')}
              >
                {isPending ? 'Zapisuję…' : '✓ Gotowe'}
              </button>
            )}

            {order.status === 'gotowe' && (
              <button
                id={`btn-received-${order.id}`}
                className="btn btn-secondary"
                style={{ flex: 1, fontSize: '0.875rem' }}
                disabled={isPending}
                onClick={() => handleStatusChange('odebrane')}
              >
                {isPending ? 'Zapisuję…' : 'Oznacz jako odebrane'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
