import type { FormRow } from '../../utils/supabase'

// Creates a form from a schema sent by the builder and returns the saved row.
export default defineEventHandler(async (event) => {
  const body = await readBody<{ title?: string, schema?: unknown }>(event)
  if (!body?.schema || typeof body.schema !== 'object') {
    throw createError({ statusCode: 400, statusMessage: 'A form schema is required.' })
  }

  const rows = await formsRequest<FormRow[]>(event, '', {
    method: 'POST',
    prefer: 'return=representation',
    body: { title: body.title || 'Untitled form', schema: body.schema }
  })
  setResponseStatus(event, 201)
  return rows[0]
})
