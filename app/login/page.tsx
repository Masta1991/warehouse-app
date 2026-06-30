'use client'

import { useActionState } from 'react'
import { loginAction } from './actions'

type State = { error: string | null }
const initialState: State = { error: null }

export default function LoginPage() {
  const [state, formAction, isPending] = useActionState(
    async (_prev: State, formData: FormData): Promise<State> => {
      const result = await loginAction(formData)
      // loginAction redirect() nie wraca — ten return jest tylko dla błędów
      return result ?? { error: null }
    },
    initialState
  )

  return (
    <main
      style={{
        minHeight: '100dvh',
        backgroundColor: 'var(--color-canvas)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
      }}
    >
      {/* Logo / nagłówek */}
      <div style={{ textAlign: 'center', marginBottom: '40px' }}>
        <div
          style={{
            width: 64,
            height: 64,
            backgroundColor: 'var(--color-ink)',
            borderRadius: 'var(--radius-xl)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 20px',
          }}
        >
          <svg
            width="32"
            height="32"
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
        </div>
        <h1
          style={{
            fontSize: '1.5rem',
            fontWeight: 700,
            color: 'var(--color-ink)',
            marginBottom: 6,
          }}
        >
          MagazynierApp
        </h1>
        <p style={{ fontSize: '0.9375rem', color: 'var(--color-ink-muted)' }}>
          System zamówień materiałowych
        </p>
      </div>

      {/* Karta logowania */}
      <div
        className="card-xl"
        style={{
          width: '100%',
          maxWidth: 420,
          boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
        }}
      >
        <h2
          style={{
            fontSize: '1.125rem',
            fontWeight: 600,
            color: 'var(--color-ink)',
            marginBottom: 24,
          }}
        >
          Zaloguj się
        </h2>

        <form action={formAction} noValidate>
          {/* Login */}
          <div style={{ marginBottom: 16 }}>
            <label
              htmlFor="login"
              style={{
                display: 'block',
                fontSize: '0.875rem',
                fontWeight: 500,
                color: 'var(--color-ink)',
                marginBottom: 6,
              }}
            >
              Login
            </label>
            <input
              id="login"
              name="login"
              type="text"
              className="input"
              placeholder="np. jkowalski"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              disabled={isPending}
              required
            />
          </div>

          {/* Hasło */}
          <div style={{ marginBottom: 24 }}>
            <label
              htmlFor="password"
              style={{
                display: 'block',
                fontSize: '0.875rem',
                fontWeight: 500,
                color: 'var(--color-ink)',
                marginBottom: 6,
              }}
            >
              Hasło
            </label>
            <input
              id="password"
              name="password"
              type="password"
              className="input"
              placeholder="••••••••"
              autoComplete="current-password"
              disabled={isPending}
              required
            />
          </div>

          {/* Błąd */}
          {state.error && (
            <div
              style={{
                backgroundColor: '#FEF2F2',
                border: '1px solid #FECACA',
                borderRadius: 'var(--radius-md)',
                padding: '10px 14px',
                marginBottom: 20,
                fontSize: '0.875rem',
                color: 'var(--color-danger)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ flexShrink: 0 }}
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              {state.error}
            </div>
          )}

          {/* Przycisk */}
          <button
            id="btn-login"
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%' }}
            disabled={isPending}
          >
            {isPending ? (
              <>
                <LoadingSpinner />
                Logowanie…
              </>
            ) : (
              'Zaloguj się'
            )}
          </button>
        </form>
      </div>

      {/* Stopka */}
      <p style={{ marginTop: 32, fontSize: '0.8125rem', color: 'var(--color-ink-muted)' }}>
        Konto nadaje administrator systemu.
      </p>
    </main>
  )
}

function LoadingSpinner() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      style={{ animation: 'spin 0.7s linear infinite' }}
    >
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  )
}
