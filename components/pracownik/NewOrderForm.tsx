'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { showToast } from '@/components/Toast'

// ── Typy ────────────────────────────────────────────────
type OrderItem = {
  id: string
  rawText: string
  quantity: string
  photoFile: File | null
  photoPreview: string | null
  linkUrl: string
  showLink: boolean
}

function createEmptyItem(): OrderItem {
  return {
    id: crypto.randomUUID(),
    rawText: '',
    quantity: '1',
    photoFile: null,
    photoPreview: null,
    linkUrl: '',
    showLink: false,
  }
}

// ── Kompresja zdjęcia przez Canvas API ──────────────────
async function compressImage(file: File, maxWidth = 1280, quality = 0.75): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      const ratio = Math.min(1, maxWidth / img.width)
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * ratio)
      canvas.height = Math.round(img.height * ratio)

      const ctx = canvas.getContext('2d')
      if (!ctx) { reject(new Error('Canvas context error')); return }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(url)
          if (blob) resolve(blob)
          else reject(new Error('toBlob returned null'))
        },
        'image/jpeg',
        quality
      )
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Image failed to load'))
    }

    img.src = url
  })
}

// ── Komponent główny ─────────────────────────────────────
export default function NewOrderForm({ userId }: { userId: string }) {
  const router = useRouter()
  const [projectName, setProjectName] = useState('')
  const [items, setItems] = useState<OrderItem[]>([createEmptyItem()])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({})

  // Sprzątanie obiektowych URL-i po odmontowaniu
  useEffect(() => {
    return () => {
      items.forEach((item) => {
        if (item.photoPreview) URL.revokeObjectURL(item.photoPreview)
      })
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Obsługa pozycji ────────────────────────────────────
  const updateItem = useCallback((id: string, patch: Partial<OrderItem>) => {
    setItems((prev) => prev.map((item) => item.id === id ? { ...item, ...patch } : item))
  }, [])

  const addItem = () => setItems((prev) => [...prev, createEmptyItem()])

  const removeItem = (id: string) => {
    setItems((prev) => {
      const item = prev.find((i) => i.id === id)
      if (item?.photoPreview) URL.revokeObjectURL(item.photoPreview)
      return prev.filter((i) => i.id !== id)
    })
  }

  // ── Wybór zdjęcia ──────────────────────────────────────
  const handlePhotoChange = (id: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Usuń stary preview
    setItems((prev) => prev.map((item) => {
      if (item.id !== id) return item
      if (item.photoPreview) URL.revokeObjectURL(item.photoPreview)
      return { ...item, photoFile: file, photoPreview: URL.createObjectURL(file) }
    }))
  }

  const removePhoto = (id: string) => {
    setItems((prev) => prev.map((item) => {
      if (item.id !== id) return item
      if (item.photoPreview) URL.revokeObjectURL(item.photoPreview)
      if (fileInputRefs.current[id]) fileInputRefs.current[id]!.value = ''
      return { ...item, photoFile: null, photoPreview: null }
    }))
  }

  // ── Zapis i wysyłka ────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    const trimmedProject = projectName.trim()
    if (!trimmedProject) { setError('Podaj nazwę budowy lub projektu.'); return }

    const validItems = items.filter((i) => i.rawText.trim())
    if (validItems.length === 0) { setError('Dodaj co najmniej jedną pozycję z opisem.'); return }

    setIsSubmitting(true)

    const supabase = createClient()

    // 1. Utwórz nagłówek zamówienia
    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .insert({ user_id: userId, project_name: trimmedProject, status: 'nowe' })
      .select('id')
      .single()

    if (orderErr || !order) {
      setError('Błąd zapisu zamówienia. Sprawdź połączenie.')
      setIsSubmitting(false)
      return
    }

    // 2. Przetwórz każdą pozycję (kompresja + upload zdjęcia)
    const itemsPayload = await Promise.all(
      validItems.map(async (item, index) => {
        let photoUrl: string | null = null

        if (item.photoFile) {
          try {
            const compressed = await compressImage(item.photoFile)
            const path = `${order.id}/${index}.jpg`

            const { error: uploadErr } = await supabase.storage
              .from('order_photos')
              .upload(path, compressed, { contentType: 'image/jpeg', upsert: true })

            if (!uploadErr) {
              const { data: urlData } = supabase.storage
                .from('order_photos')
                .getPublicUrl(path)
              photoUrl = urlData.publicUrl
            }
          } catch {
            // Kontynuuj bez zdjęcia – nie blokuj zamówienia
          }
        }

        return {
          order_id: order.id,
          raw_text: item.rawText.trim(),
          quantity: Math.max(1, parseInt(item.quantity) || 1),
          photo_url: photoUrl,
          link_url: item.linkUrl.trim() || null,
          is_checked: false,
        }
      })
    )

    // 3. Zapisz pozycje
    const { error: itemsErr } = await supabase.from('order_items').insert(itemsPayload)

    if (itemsErr) {
      setError('Zamówienie złożone, ale błąd przy zapisie pozycji. Skontaktuj się z magazynem.')
      setIsSubmitting(false)
      return
    }

    // Sukces → wróć do historii
    showToast('Zamówienie wysłane! ✓')
    window.location.href = '/pracownik'
  }

  // ── Render ─────────────────────────────────────────────
  return (
    <main style={{ minHeight: '100dvh', backgroundColor: 'var(--color-canvas)', paddingBottom: 60 }}>

      {/* Nagłówek */}
      <header
        style={{
          backgroundColor: 'var(--color-ink)',
          padding: '0 16px',
          display: 'flex',
          alignItems: 'center',
          height: 60,
          gap: 12,
          position: 'sticky',
          top: 0,
          zIndex: 10,
        }}
      >
        <button
          id="btn-back"
          onClick={() => router.back()}
          disabled={isSubmitting}
          style={{
            background: 'none',
            border: 'none',
            color: 'white',
            cursor: 'pointer',
            padding: '8px',
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            alignItems: 'center',
            minHeight: 44,
            minWidth: 44,
            justifyContent: 'center',
          }}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6"/>
          </svg>
        </button>
        <span style={{ color: 'white', fontWeight: 700, fontSize: '1rem', letterSpacing: '-0.01em' }}>
          Nowe zamówienie
        </span>
      </header>

      <form onSubmit={handleSubmit} noValidate style={{ padding: '24px 16px' }}>

        {/* Nazwa budowy */}
        <div style={{ marginBottom: 28 }}>
          <label
            htmlFor="project-name"
            style={{ display: 'block', fontWeight: 600, fontSize: '0.9375rem', marginBottom: 8 }}
          >
            Budowa / projekt
          </label>
          <input
            id="project-name"
            type="text"
            className="input"
            placeholder="np. Budowa Warszawa ul. Złota"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            disabled={isSubmitting}
          />
        </div>

        {/* Pozycje zamówienia */}
        <div style={{ marginBottom: 16 }}>
          <p
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              color: 'var(--color-ink-muted)',
              textTransform: 'uppercase',
              letterSpacing: '0.07em',
              marginBottom: 14,
            }}
          >
            Pozycje ({items.length})
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {items.map((item, index) => (
              <ItemCard
                key={item.id}
                item={item}
                index={index}
                isSubmitting={isSubmitting}
                onUpdate={(patch) => updateItem(item.id, patch)}
                onRemove={() => removeItem(item.id)}
                onPhotoChange={(e) => handlePhotoChange(item.id, e)}
                onRemovePhoto={() => removePhoto(item.id)}
                canRemove={items.length > 1}
                fileInputRef={(el) => { fileInputRefs.current[item.id] = el }}
              />
            ))}
          </div>
        </div>

        {/* Dodaj pozycję */}
        <button
          id="btn-dodaj-pozycje"
          type="button"
          className="btn btn-secondary"
          onClick={addItem}
          disabled={isSubmitting}
          style={{ width: '100%', marginBottom: 28 }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Dodaj kolejną pozycję
        </button>

        {/* Błąd */}
        {error && (
          <div
            style={{
              backgroundColor: '#FEF2F2',
              border: '1px solid #FECACA',
              borderRadius: 'var(--radius-md)',
              padding: '12px 16px',
              marginBottom: 20,
              fontSize: '0.875rem',
              color: 'var(--color-danger)',
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ flexShrink: 0, marginTop: 1 }}>
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            {error}
          </div>
        )}

        {/* Wyślij */}
        <button
          id="btn-wyslij-zamowienie"
          type="submit"
          className="btn btn-primary"
          style={{ width: '100%', fontSize: '1rem', padding: '15px 20px' }}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <SpinnerIcon />
              Wysyłanie…
            </>
          ) : (
            <>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13"/>
                <polygon points="22 2 15 22 11 13 2 9 22 2"/>
              </svg>
              Wyślij zamówienie
            </>
          )}
        </button>

      </form>
    </main>
  )
}

// ── Karta pojedynczej pozycji ────────────────────────────
interface ItemCardProps {
  item: OrderItem
  index: number
  isSubmitting: boolean
  onUpdate: (patch: Partial<OrderItem>) => void
  onRemove: () => void
  onPhotoChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  onRemovePhoto: () => void
  canRemove: boolean
  fileInputRef: (el: HTMLInputElement | null) => void
}

function ItemCard({
  item,
  index,
  isSubmitting,
  onUpdate,
  onRemove,
  onPhotoChange,
  onRemovePhoto,
  canRemove,
  fileInputRef,
}: ItemCardProps) {
  return (
    <div
      className="card"
      style={{
        padding: '16px',
        borderLeft: '3px solid var(--color-ink)',
        position: 'relative',
      }}
    >
      {/* Nagłówek pozycji */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <span
          style={{
            fontSize: '0.75rem',
            fontWeight: 700,
            color: 'var(--color-ink-muted)',
            textTransform: 'uppercase',
            letterSpacing: '0.07em',
          }}
        >
          Poz. {index + 1}
        </span>
        {canRemove && (
          <button
            id={`btn-usun-${index}`}
            type="button"
            onClick={onRemove}
            disabled={isSubmitting}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--color-danger)',
              cursor: 'pointer',
              padding: '4px 8px',
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.8125rem',
              fontWeight: 500,
              fontFamily: 'inherit',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>
            </svg>
            Usuń
          </button>
        )}
      </div>

      {/* Opis materiału */}
      <div style={{ marginBottom: 14 }}>
        <label
          htmlFor={`item-text-${index}`}
          style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 500, marginBottom: 6, color: 'var(--color-ink)' }}
        >
          Opis materiału
        </label>
        <textarea
          id={`item-text-${index}`}
          className="input"
          placeholder="np. Rury PVC 50mm, Cement worki 25kg…"
          value={item.rawText}
          onChange={(e) => onUpdate({ rawText: e.target.value })}
          disabled={isSubmitting}
          rows={2}
          style={{ resize: 'vertical', minHeight: 52 }}
        />
      </div>

      {/* Ilość */}
      <div style={{ marginBottom: 14 }}>
        <label
          htmlFor={`item-qty-${index}`}
          style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 500, marginBottom: 6, color: 'var(--color-ink)' }}
        >
          Ilość
        </label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            onClick={() => onUpdate({ quantity: String(Math.max(1, (parseInt(item.quantity) || 1) - 1)) })}
            disabled={isSubmitting || parseInt(item.quantity) <= 1}
            style={{
              width: 44,
              height: 44,
              border: '1px solid var(--color-hairline)',
              backgroundColor: 'var(--color-surface-1)',
              borderRadius: 'var(--radius-md)',
              cursor: 'pointer',
              fontSize: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            −
          </button>
          <input
            id={`item-qty-${index}`}
            type="number"
            min="1"
            className="input"
            value={item.quantity}
            onChange={(e) => onUpdate({ quantity: e.target.value })}
            disabled={isSubmitting}
            style={{ textAlign: 'center', flex: 1, fontWeight: 600, fontSize: '1.0625rem' }}
          />
          <button
            type="button"
            onClick={() => onUpdate({ quantity: String((parseInt(item.quantity) || 1) + 1) })}
            disabled={isSubmitting}
            style={{
              width: 44,
              height: 44,
              border: '1px solid var(--color-hairline)',
              backgroundColor: 'var(--color-surface-1)',
              borderRadius: 'var(--radius-md)',
              cursor: 'pointer',
              fontSize: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            +
          </button>
        </div>
      </div>

      {/* Zdjęcie */}
      <div style={{ marginBottom: 12 }}>
        <input
          ref={fileInputRef}
          id={`photo-input-${index}`}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={onPhotoChange}
          style={{ display: 'none' }}
        />

        {item.photoPreview ? (
          <div style={{ position: 'relative', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.photoPreview}
              alt="Podgląd zdjęcia"
              style={{ width: '100%', height: 160, objectFit: 'cover', display: 'block' }}
            />
            <button
              type="button"
              onClick={onRemovePhoto}
              disabled={isSubmitting}
              style={{
                position: 'absolute',
                top: 8,
                right: 8,
                backgroundColor: 'rgba(0,0,0,0.65)',
                border: 'none',
                color: 'white',
                borderRadius: 'var(--radius-pill)',
                padding: '5px 12px',
                fontSize: '0.8125rem',
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontWeight: 500,
              }}
            >
              Usuń zdjęcie
            </button>
          </div>
        ) : (
          <button
            id={`btn-foto-${index}`}
            type="button"
            onClick={() => document.getElementById(`photo-input-${index}`)?.click()}
            disabled={isSubmitting}
            style={{
              width: '100%',
              border: '1.5px dashed var(--color-hairline)',
              backgroundColor: 'var(--color-canvas)',
              borderRadius: 'var(--radius-md)',
              padding: '14px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              color: 'var(--color-ink-muted)',
              fontSize: '0.875rem',
              fontWeight: 500,
              fontFamily: 'inherit',
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
              <circle cx="12" cy="13" r="4"/>
            </svg>
            Dodaj zdjęcie (opcjonalne)
          </button>
        )}
      </div>

      {/* Link */}
      {item.showLink ? (
        <div>
          <label
            htmlFor={`item-link-${index}`}
            style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 500, marginBottom: 6, color: 'var(--color-ink)' }}
          >
            Link do produktu (opcjonalne)
          </label>
          <input
            id={`item-link-${index}`}
            type="url"
            className="input"
            placeholder="https://sklep.pl/produkt"
            value={item.linkUrl}
            onChange={(e) => onUpdate({ linkUrl: e.target.value })}
            disabled={isSubmitting}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onUpdate({ showLink: true })}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--color-ink-muted)',
            fontSize: '0.8125rem',
            fontWeight: 500,
            cursor: 'pointer',
            padding: '6px 0',
            fontFamily: 'inherit',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
          </svg>
          + Dodaj link do produktu
        </button>
      )}
    </div>
  )
}

// ── Spinner ──────────────────────────────────────────────
function SpinnerIcon() {
  return (
    <svg
      width="16" height="16" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
      style={{ animation: 'spin 0.7s linear infinite', flexShrink: 0 }}
    >
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
    </svg>
  )
}
