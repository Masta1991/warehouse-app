import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { pathname } = request.nextUrl

  // Odświeżamy sesję (wymagane przez @supabase/ssr)
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Strony publiczne – nie wymagają sesji
  const publicPaths = ['/login']
  if (publicPaths.includes(pathname)) {
    // Zalogowany użytkownik próbuje wejść na /login → przekieruj do panelu
    if (user) {
      const { data: profile } = await supabase
        .from('users')
        .select('role')
        .eq('id', user.id)
        .single()

      if (profile?.role === 'magazynier') {
        return NextResponse.redirect(new URL('/magazynier', request.url))
      }
      return NextResponse.redirect(new URL('/pracownik', request.url))
    }
    return supabaseResponse
  }

  // Brak sesji → przekieruj na /login
  if (!user) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // Pobieramy rolę z tabeli users
  const { data: profile } = await supabase
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single()

  const role = profile?.role as 'pracownik' | 'magazynier' | null

  // Jeśli nie można odczytać roli (np. RLS), przepuść request — nie pętluj
  if (!role) return supabaseResponse

  // Ochrona tras — pracownik nie może wejść na /magazynier i odwrotnie
  if (pathname.startsWith('/magazynier') && role !== 'magazynier') {
    return NextResponse.redirect(new URL('/pracownik', request.url))
  }
  if (pathname.startsWith('/pracownik') && role !== 'pracownik') {
    return NextResponse.redirect(new URL('/magazynier', request.url))
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest.json|icons|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
