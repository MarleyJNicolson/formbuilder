<script setup lang="ts">
import { saveForm, startNewForm } from '~/composables/useFormSchema'

interface FormSummary {
  id: string
  title: string
  created_at: string
  updated_at: string
}

const router = useRouter()
const forms = ref<FormSummary[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const busy = ref(false)
// The row whose delete is waiting for a second click.
const confirmingId = ref<string | null>(null)

async function refresh() {
  loading.value = true
  error.value = null
  try {
    forms.value = await $fetch<FormSummary[]>('/api/forms')
  } catch {
    error.value = 'Could not load your forms. Check the connection and try again.'
  } finally {
    loading.value = false
  }
}

async function newForm() {
  busy.value = true
  try {
    startNewForm()
    const id = await saveForm()
    await router.push({ path: '/builder', query: { id } })
  } catch {
    error.value = 'Could not create a form. Check the connection and try again.'
  } finally {
    busy.value = false
  }
}

async function deleteForm(id: string) {
  busy.value = true
  try {
    await $fetch(`/api/forms/${id}`, { method: 'DELETE' })
    forms.value = forms.value.filter(form => form.id !== id)
  } catch {
    error.value = 'Could not delete the form. Try again.'
  } finally {
    busy.value = false
    confirmingId.value = null
  }
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
}

onMounted(refresh)
</script>

<template>
  <ClientOnly>
    <UContainer class="space-y-6 py-8">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-3xl font-semibold tracking-tight">My forms</h1>
          <p class="text-sm text-muted">Open a form to change it, or preview how it runs.</p>
        </div>
        <UButton icon="i-lucide-plus" label="New form" :loading="busy" @click="newForm" />
      </div>

      <UAlert v-if="error" color="error" variant="subtle" :title="error" icon="i-lucide-triangle-alert" />

      <div v-if="loading" class="text-sm text-muted">Loading forms…</div>

      <UCard v-else-if="!forms.length">
        <p class="text-sm text-muted">No forms yet. Create one to get started.</p>
      </UCard>

      <ul v-else class="space-y-3">
        <li v-for="form in forms" :key="form.id">
          <UCard>
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p class="font-medium">{{ form.title }}</p>
                <p class="text-sm text-muted">Last changed {{ formatDate(form.updated_at) }}</p>
              </div>

              <div class="flex flex-wrap gap-2">
                <UButton :to="{ path: '/builder', query: { id: form.id } }" icon="i-lucide-pencil" label="Open" />
                <UButton :to="{ path: '/preview', query: { id: form.id } }" icon="i-lucide-eye" label="Preview" color="neutral" variant="outline" />
                <UButton
                  v-if="confirmingId !== form.id"
                  icon="i-lucide-trash-2"
                  label="Delete"
                  color="error"
                  variant="ghost"
                  @click="confirmingId = form.id"
                />
                <template v-else>
                  <UButton label="Confirm delete" color="error" :loading="busy" @click="deleteForm(form.id)" />
                  <UButton label="Cancel" color="neutral" variant="outline" @click="confirmingId = null" />
                </template>
              </div>
            </div>
          </UCard>
        </li>
      </ul>
    </UContainer>
  </ClientOnly>
</template>
