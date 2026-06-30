'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function toggleItemCheck(
  itemId: string,
  isChecked: boolean
): Promise<{ error: string | null }> {
  const supabase = await createClient()

  const { error } = await supabase
    .from('order_items')
    .update({ is_checked: isChecked })
    .eq('id', itemId)

  if (error) return { error: error.message }

  revalidatePath('/magazynier')
  return { error: null }
}

export async function markOrderDone(
  orderId: string
): Promise<{ error: string | null }> {
  const supabase = await createClient()

  const { error } = await supabase
    .from('orders')
    .update({ status: 'gotowe' })
    .eq('id', orderId)

  if (error) return { error: error.message }

  revalidatePath('/magazynier')
  return { error: null }
}

export async function markOrderReceived(
  orderId: string
): Promise<{ error: string | null }> {
  const supabase = await createClient()

  const { error } = await supabase
    .from('orders')
    .update({ status: 'odebrane' })
    .eq('id', orderId)

  if (error) return { error: error.message }

  revalidatePath('/magazynier')
  return { error: null }
}

export async function markOrderInProgress(
  orderId: string
): Promise<{ error: string | null }> {
  const supabase = await createClient()

  const { error } = await supabase
    .from('orders')
    .update({ status: 'w_trakcie' })
    .eq('id', orderId)

  if (error) return { error: error.message }

  revalidatePath('/magazynier')
  return { error: null }
}
