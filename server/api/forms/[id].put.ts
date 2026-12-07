import type { FormRow } from '../../utils/supabase'

// Saves changes to an existing form: its title and schema.
export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  const body = await readBody<{ title?: string, schema?: unknown }>(event)
  if (!body?.schema || typeof body.schema !== 'object') {
    throw createError({ statusCode: 400, statusMessage: 'A form schema is required.' })
  }

  const rows = await formsRequest<FormRow[]>(event, `?id=eq.${encodeURIComponent(id ?? '')}`, {
    method: 'PATCH',
    prefer: 'return=representation',
    body: { title: body.title || 'Untitled form', schema: body.schema, updated_at: new Date().toISOString() }
  })
  if (!rows.length) {
    throw createError({ statusCode: 404, statusMessage: 'Form not found.' })
  }
  return rows[0]
})
