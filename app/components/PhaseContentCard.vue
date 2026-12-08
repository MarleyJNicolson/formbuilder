<script setup lang="ts">
import type { PhaseContent } from '~/utils/formSchema'
import { isAlertBlock } from '~/utils/formSchema'

// One piece of phase content in the builder: a title or an alert block, editable in place.
defineProps<{ item: PhaseContent }>()
defineEmits<{ remove: [] }>()
</script>

<template>
  <div class="flex items-start gap-3 rounded-lg border border-[#a9a9a9] bg-white p-4">
    <div class="min-w-0 flex-1 space-y-2">
      <p class="text-xs font-medium uppercase tracking-wide text-muted">{{ isAlertBlock(item.question) ? 'Alert block' : 'Title' }}</p>
      <UFormField :label="isAlertBlock(item.question) ? 'Title' : 'Text'">
        <UInput v-model="item.question.label" class="w-full" />
      </UFormField>
      <UFormField v-if="isAlertBlock(item.question)" label="Message">
        <UTextarea v-model="item.question.message" :rows="3" class="w-full" />
      </UFormField>
      <UAlert
        v-if="isAlertBlock(item.question)"
        :title="item.question.label || 'Alert block'"
        :description="item.question.message || undefined"
        color="info"
        variant="subtle"
        icon="i-lucide-info"
      />
      <p v-else class="text-xl font-semibold">{{ item.question.label }}</p>
    </div>
    <UButton
      icon="i-lucide-trash-2"
      color="error"
      variant="ghost"
      size="xs"
      aria-label="Delete content"
      @click="$emit('remove')"
    />
  </div>
</template>
