import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import NewOrderForm from '@/components/pracownik/NewOrderForm'

export const metadata = {
  title: 'Nowe zamówienie – MagazynierApp',
}

export default async function NoweZamowieniePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  return <NewOrderForm userId={user.id} />
}
