import type { FormRow } from '../../utils/supabase'

// Loads one saved form, including its schema.
export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  const rows = await formsRequest<FormRow[]>(event, `?id=eq.${encodeURIComponent(id ?? '')}&select=*`)
  if (!rows.length) {
    throw createError({ statusCode: 404, statusMessage: 'Form not found.' })
  }
  return rows[0]
})
