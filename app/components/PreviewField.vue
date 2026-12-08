<script setup lang="ts">
import type { QuestionDef } from '~/utils/formSchema'
import { fieldTypeMap, isAlertBlock, isContent, isDisplayOnly } from '~/utils/formSchema'

const props = defineProps<{
  question: QuestionDef
  required: boolean
  modelValue: unknown
}>()

const emit = defineEmits<{
  'update:modelValue': [value: unknown]
}>()

const def = computed(() => fieldTypeMap[props.question.type])
const numericTypes = ['currency']
// Components that need a live service in the app are shown as a placeholder in the preview.
const placeholderTypes = ['product_carousel']

const radioItems = computed(() => props.question.options.map(o => ({ label: o, value: o })))

// Email and phone numbers get the matching keyboard and validation in the browser.
const inputType = computed(() => {
  if (props.question.type === 'email') return 'email'
  if (props.question.type === 'phone') return 'tel'
  return 'text'
})

function set(value: unknown) {
  emit('update:modelValue', value)
}
</script>

<template>
  <!-- Content: shown to the user, takes no answer. A title, or an alert block. -->
  <UAlert
    v-if="isAlertBlock(question)"
    :title="question.label"
    :description="question.message || undefined"
    color="info"
    variant="subtle"
    icon="i-lucide-info"
  />
  <p v-else-if="isContent(question)" class="text-xl font-semibold">{{ question.label }}</p>

  <!-- Template: display-only text, takes no answer -->
  <div v-else-if="isDisplayOnly(question)" class="space-y-2 rounded-md bg-elevated p-3 text-sm">
    <p class="text-muted">{{ question.label }}</p>
    <ul v-if="question.parts.length" class="list-disc space-y-1 pl-5">
      <li v-for="part in question.parts" :key="part.id">{{ part.label }}</li>
    </ul>
  </div>

  <!-- Checkbox carries its own label, so it gets no separate form label -->
  <UFormField
    v-else-if="question.type !== 'checkbox'"
    :label="question.label"
    :required="required"
    :help="question.placeholder || undefined"
  >
    <URadioGroup
      v-if="question.type === 'radio'"
      :model-value="modelValue as string | undefined"
      :items="radioItems"
      @update:model-value="set"
    />
    <USelectMenu
      v-else-if="question.type === 'smart_select'"
      :model-value="modelValue as string | undefined"
      :items="question.options"
      placeholder="Select an option"
      class="w-full"
      @update:model-value="set"
    />
    <UInputNumber
      v-else-if="numericTypes.includes(question.type)"
      :model-value="modelValue as number | null | undefined"
      :format-options="question.type === 'currency' ? { style: 'currency', currency: 'GBP' } : undefined"
      :placeholder="question.placeholder || undefined"
      class="w-full"
      @update:model-value="set"
    />
    <div
      v-else-if="placeholderTypes.includes(question.type)"
      class="flex items-center gap-2 rounded-md border border-dashed border-default p-3 text-sm text-muted"
    >
      <UIcon name="i-lucide-layout-grid" />
      {{ def?.label }} component, shown as a placeholder in the preview.
    </div>
    <!-- Input, email, phone, and the lookups (vehicle, franchise, address) take typed text in the preview -->
    <UInput
      v-else
      :type="inputType"
      :model-value="modelValue as string | undefined"
      :placeholder="question.placeholder || undefined"
      class="w-full"
      @update:model-value="set"
    />
  </UFormField>

  <!-- Declaration: its text, then the confirmation message as a checkbox -->
  <div v-else class="space-y-3">
    <p v-if="question.declarationText" class="whitespace-pre-line text-sm">{{ question.declarationText }}</p>
    <UCheckbox
      :model-value="modelValue === true"
      :label="question.label"
      :help="question.placeholder || undefined"
      @update:model-value="set"
    />
  </div>
</template>
