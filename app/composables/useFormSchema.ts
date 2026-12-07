import type { FormSchema } from '~/utils/formSchema'
import { defaultSchema } from '~/utils/formSchema'

/** A saved form as the server returns it. */
export interface FormRecord {
  id: string
  title: string
  schema: FormSchema
  created_at: string
  updated_at: string
}

/**
 * The schema being edited in the builder and shown in the preview.
 * Kept in shared state. Saved forms are loaded and saved through /api/forms.
 */
export function useFormSchema() {
  return useState<FormSchema>('form-builder-schema', () => defaultSchema())
}

/** Which saved form is open, and its save state. `id` is null for a form not saved yet. */
export function useFormRecord() {
  return useState('form-builder-record', () => ({
    id: null as string | null,
    savedAt: null as string | null,
    saving: false,
    error: null as string | null
  }))
}

/** Loads a saved form into the shared schema. */
export async function openForm(id: string) {
  const schema = useFormSchema()
  const record = useFormRecord()
  const row = await $fetch<FormRecord>(`/api/forms/${id}`)
  schema.value = row.schema
  record.value = { id: row.id, savedAt: row.updated_at, saving: false, error: null }
}

/** Starts a new unsaved form from the sample. */
export function startNewForm() {
  useFormSchema().value = defaultSchema()
  useFormRecord().value = { id: null, savedAt: null, saving: false, error: null }
}

/** Saves the open form. Updates it if it was saved before, otherwise creates it. Returns its id. */
export async function saveForm(): Promise<string> {
  const schema = useFormSchema()
  const record = useFormRecord()
  record.value.saving = true
  record.value.error = null
  try {
    const body = { title: schema.value.title, schema: schema.value }
    const row = record.value.id
      ? await $fetch<FormRecord>(`/api/forms/${record.value.id}`, { method: 'PUT', body })
      : await $fetch<FormRecord>('/api/forms', { method: 'POST', body })
    record.value.id = row.id
    record.value.savedAt = row.updated_at
    return row.id
  } catch (error) {
    record.value.error = 'Could not save. Check the connection and try again.'
    throw error
  } finally {
    record.value.saving = false
  }
}
