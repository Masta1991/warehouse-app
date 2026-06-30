import { redirect } from 'next/navigation'

// Strona główna – middleware przekieruje zalogowanych użytkowników,
// a niezalogowanych na /login
export default function HomePage() {
  redirect('/login')
}
