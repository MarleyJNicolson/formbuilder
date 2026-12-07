<script setup lang="ts">
import type { Condition, ConditionChoice, ConditionOperator } from '~/utils/formSchema'

const props = defineProps<{
  /** Every condition in the list must hold. */
  modelValue: Condition[]
  /** What the conditions can refer to: other questions for a field, other steps for a step lock. */
  choices: ConditionChoice[]
  label: string
  /** Operators on offer. Defaults to the field operators. */
  operators?: { label: string, value: ConditionOperator }[]
  /** When set, the value is picked from these rather than typed. */
  valueOptions?: ConditionChoice[]
}>()

const emit = defineEmits<{
  'update:modelValue': [value: Condition[]]
}>()

const defaultOperators: { label: string, value: ConditionOperator }[] = [
  { label: 'Is equal to', value: 'equals' },
  { label: 'Not equal to', value: 'not_equals' },
  { label: 'Is empty', value: 'empty' }
]

const operatorItems = computed(() => props.operators ?? defaultOperators)

function addCondition() {
  const first = props.choices[0]
  if (!first) return
  emit('update:modelValue', [
    ...props.modelValue,
    {
      questionKey: first.value,
      operator: operatorItems.value[0]?.value ?? 'equals',
      value: props.valueOptions?.[0]?.value ?? ''
    }
  ])
}

function removeCondition(index: number) {
  emit('update:modelValue', props.modelValue.filter((_, i) => i !== index))
}

function patch(index: number, part: Partial<Condition>) {
  emit('update:modelValue', props.modelValue.map((c, i) => (i === index ? { ...c, ...part } : c)))
}
</script>

<template>
  <div class="flex gap-4">
    <span class="w-24 shrink-0 pt-2 text-sm font-medium text-[#36424a]">{{ label }}</span>

    <div class="min-w-0 flex-1 space-y-3">
      <div v-for="(condition, index) in modelValue" :key="index" class="space-y-2">
        <p v-if="index > 0" class="text-xs font-medium uppercase tracking-wide text-muted">And</p>
        <USelect
          :model-value="condition.questionKey"
          :items="choices"
          size="sm"
          class="w-full"
          @update:model-value="(v: string) => patch(index, { questionKey: v })"
        />
        <USelect
          :model-value="condition.operator"
          :items="operatorItems"
          size="sm"
          class="w-full"
          @update:model-value="(v: ConditionOperator) => patch(index, { operator: v })"
        />
        <USelect
          v-if="valueOptions && condition.operator !== 'empty'"
          :model-value="condition.value"
          :items="valueOptions"
          size="sm"
          class="w-full"
          @update:model-value="(v: string) => patch(index, { value: v })"
        />
        <UInput
          v-else-if="condition.operator !== 'empty'"
          :model-value="condition.value"
          placeholder="Answer value"
          size="sm"
          class="w-full"
          @update:model-value="(v: string) => patch(index, { value: v })"
        />
        <div class="flex justify-end">
          <UButton icon="i-lucide-x" label="Remove" color="neutral" variant="link" size="xs" @click="removeCondition(index)" />
        </div>
      </div>

      <div class="flex justify-end">
        <UButton
          icon="i-lucide-plus"
          label="Add condition"
          color="neutral"
          variant="link"
          size="xs"
          :disabled="choices.length === 0"
          @click="addCondition"
        />
      </div>
    </div>
  </div>
</template>
