import type { FormRow } from '../../utils/supabase'

// Lists saved forms, most recently changed first. The schema is left out to keep the list light.
export default defineEventHandler(async (event) => {
  return formsRequest<Pick<FormRow, 'id' | 'title' | 'created_at' | 'updated_at'>[]>(
    event,
    '?select=id,title,created_at,updated_at&order=updated_at.desc'
  )
})
