import type { H3Event } from 'h3'

/** One row of the forms table, as Supabase returns it. */
export interface FormRow {
  id: string
  title: string
  schema: unknown
  created_at: string
  updated_at: string
}

/**
 * Calls the Supabase REST API for the forms table on the server.
 * The key never reaches the browser: it is read from runtime config on the server only.
 */
export function formsRequest<T>(event: H3Event, path: string, init: { method?: string, body?: unknown, prefer?: string } = {}) {
  const config = useRuntimeConfig(event)
  if (!config.supabaseUrl || !config.supabaseKey) {
    throw createError({ statusCode: 500, statusMessage: 'Supabase is not configured. Set NUXT_SUPABASE_URL and NUXT_SUPABASE_KEY.' })
  }

  const headers: Record<string, string> = {
    apikey: config.supabaseKey,
    Authorization: `Bearer ${config.supabaseKey}`,
    'Content-Type': 'application/json'
  }
  if (init.prefer) headers.Prefer = init.prefer

  return $fetch<T>(`${config.supabaseUrl}/rest/v1/forms${path}`, {
    method: (init.method ?? 'GET') as 'GET',
    headers,
    body: init.body as BodyInit | undefined
  })
}
