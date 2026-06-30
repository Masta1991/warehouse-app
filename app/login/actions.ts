'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export async function loginAction(formData: FormData) {
  const loginRaw = formData.get('login') as string
  const password = formData.get('password') as string

  const login = loginRaw?.trim().toLowerCase()
  if (!login || !password) return { error: 'Wypełnij login i hasło.' }

  const email = `${login}@app.local`
  const supabase = await createClient()

  const { error: authError } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (authError) return { error: 'Nieprawidłowy login lub hasło.' }

  // Pobierz rolę i przekieruj
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Błąd sesji. Spróbuj ponownie.' }

  const { data: profile } = await supabase
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role === 'magazynier') {
    redirect('/magazynier')
  }

  redirect('/pracownik')
}
