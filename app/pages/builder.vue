<script setup lang="ts">
import type { ColumnWidth, ConditionChoice, ConditionOperator, PhaseDef, QuestionDef, StepDef } from '~/utils/formSchema'
import {
  answerItems,
  answerKeys,
  contentAt,
  fieldTypeGroups,
  fieldTypeMap,
  isAlertBlock,
  isContent,
  isDisplayOnly,
  isTemplate,
  makePhase,
  makeQuestion,
  makeStep,
  componentJson,
  phaseJson,
  stepJson,
  stepStatuses
} from '~/utils/formSchema'

const schema = useFormSchema()
const record = useFormRecord()
const route = useRoute()
const router = useRouter()

// A form opened from the forms list must load before it can be edited or saved.
// Until then the form is not shown, so an empty form cannot be saved over the real one.
const waitingForForm = computed(() => typeof route.query.id === 'string' && !record.value.id)

// Tabs across the top are phases; the cards in the selected phase are steps; questions sit in steps.
const selectedPhaseId = ref<string | null>(null)
const selectedStepId = ref<string | null>(null)

const selectedPhase = computed<PhaseDef | undefined>(() =>
  schema.value.phases.find(p => p.id === selectedPhaseId.value) ?? schema.value.phases[0]
)
const selectedStep = computed<StepDef | undefined>(() =>
  selectedPhase.value?.steps.find(s => s.id === selectedStepId.value) ?? selectedPhase.value?.steps[0]
)

// Every question across all phases and steps, so conditions can reference any answer.
const allQuestions = computed<QuestionDef[]>(() =>
  schema.value.phases.flatMap(p => p.steps.flatMap(s => s.questions))
)

const widthItems: { label: string, value: ColumnWidth }[] = [
  { label: 'Full width', value: 'full' },
  { label: 'Half', value: 'half' },
  { label: 'Third', value: 'third' }
]

// Open/closed state for "Edit" and "Advanced settings" panels. Keys look like "step-adv-<id>".
const openPanels = reactive<Record<string, boolean>>({})
function panelKey(kind: string, id: string) {
  return `${kind}-${id}`
}
function isOpen(key: string) {
  return openPanels[key] === true
}
function togglePanel(key: string) {
  openPanels[key] = !isOpen(key)
}

function selectPhase(phase: PhaseDef) {
  selectedPhaseId.value = phase.id
  selectedStepId.value = phase.steps[0]?.id ?? null
}

function selectStep(step: StepDef) {
  selectedStepId.value = step.id
}

function addPhase() {
  const phase = makePhase(`Phase ${schema.value.phases.length + 1}`)
  schema.value.phases.push(phase)
  selectPhase(phase)
}

function removePhase(id: string) {
  if (schema.value.phases.length <= 1) return
  schema.value.phases = schema.value.phases.filter(p => p.id !== id)
  selectPhase(schema.value.phases[0]!)
}

// Adds a step above the step at index. Index equal to the number of steps adds it after the last one.
function addStepAt(phase: PhaseDef, index: number) {
  const step = makeStep(`Step ${phase.steps.length + 1}`)
  // Content above a step moves down with it. Content after the last step stays above a step added after it.
  if (index < phase.steps.length) {
    for (const item of phase.content ?? []) {
      if (item.position >= index) item.position++
    }
  }
  phase.steps.splice(index, 0, step)
  selectStep(step)
}

function removeStep(phase: PhaseDef, id: string) {
  if (phase.steps.length <= 1) return
  const index = phase.steps.findIndex(s => s.id === id)
  phase.steps = phase.steps.filter(s => s.id !== id)
  // Content below the removed step moves up with the steps it sits among.
  for (const item of phase.content ?? []) {
    if (item.position > index) item.position--
  }
  if (selectedStepId.value === id) selectedStepId.value = phase.steps[0]?.id ?? null
}

function moveItem<T>(list: T[], index: number, direction: -1 | 1) {
  const target = index + direction
  if (target < 0 || target >= list.length) return
  const [item] = list.splice(index, 1)
  list.splice(target, 0, item!)
}

// Field types add a question to the selected step.
function addQuestion(type: string) {
  if (!selectedStep.value) return
  selectedStep.value.questions.push(makeQuestion(type))
}

// Content (titles and alert blocks) comes from the Content group. A phase's plus menu offers a step or content.
const contentTypes = fieldTypeGroups.find(group => group.group === 'content')?.types ?? []

// The plus menu at a point in the phase: index is the step it sits above (the number of steps is the end).
function phaseMenu(phase: PhaseDef, index = phase.steps.length) {
  return [[
    { label: 'Add step', icon: 'i-lucide-square-plus', onSelect: () => addStepAt(phase, index) },
    {
      label: 'Add content',
      icon: 'i-lucide-type',
      children: [contentTypes.map(type => ({
        label: type.label,
        onSelect: () => addPhaseContentAt(phase, index, type.key)
      }))]
    }
  ]]
}

function addPhaseContentAt(phase: PhaseDef, index: number, type: string) {
  phase.content = [...(phase.content ?? []), { position: index, question: makeQuestion(type) }]
}

function removePhaseContent(phase: PhaseDef, id: string) {
  phase.content = (phase.content ?? []).filter(item => item.question.id !== id)
}

function removeQuestion(step: StepDef, id: string) {
  step.questions = step.questions.filter(q => q.id !== id)
}

// Parts of a component such as Title & Name. Each part is answered on its own.
const partTypeItems: { label: string, value: string }[] = [
  { label: 'Input', value: 'text' },
  { label: 'Select', value: 'smart_select' }
]

function addPart(question: QuestionDef) {
  question.parts.push(makeQuestion('text', 'New part'))
}

function removePart(question: QuestionDef, id: string) {
  question.parts = question.parts.filter(p => p.id !== id)
}

function optionsText(question: QuestionDef): string {
  return question.options.join('\n')
}

function setOptions(question: QuestionDef, text: string) {
  question.options = text.split('\n').map(o => o.trim()).filter(Boolean)
}

// Conditions refer to answers. Each part of a component is its own answer, but a component
// cannot refer to its own answers.
function conditionChoices(question: QuestionDef): ConditionChoice[] {
  const own = new Set(answerKeys(question))
  return allQuestions.value
    .flatMap(parent => answerItems(parent).map(item => ({ item, parent })))
    .filter(({ item }) => !own.has(item.questionKey))
    .map(({ item, parent }) => ({
      value: item.questionKey,
      label: parent.parts.length ? `${parent.label} - ${item.label}` : item.label
    }))
}

// "Locked when" on a step refers to other steps, and checks their status: Not started, In progress or Completed.
function stepChoices(step: StepDef): ConditionChoice[] {
  return schema.value.phases
    .flatMap(p => p.steps)
    .filter(s => s.id !== step.id)
    .map(s => ({ value: s.id, label: s.title }))
}

const stepLockOperators: { label: string, value: ConditionOperator }[] = [
  { label: 'Is', value: 'equals' },
  { label: 'Is not', value: 'not_equals' }
]
const stepLockValues: ConditionChoice[] = stepStatuses.map(status => ({ value: status, label: status }))

function setDisableReasons(step: StepDef, text: string) {
  step.disableReasons = text.split('\n').map(o => o.trim()).filter(Boolean)
}

// Option rows are labelled A, B, C ... as in the design.
function optionLetter(index: number) {
  return String.fromCharCode(65 + index)
}

// New form starts an empty, unsaved form. It does not overwrite the saved one.
function newForm() {
  startNewForm()
  selectPhase(schema.value.phases[0]!)
  router.replace({ query: {} })
}

async function save() {
  try {
    const id = await saveForm()
    if (route.query.id !== id) await router.replace({ query: { id } })
  } catch {
    // The error message is shown next to the Save button.
  }
}

onMounted(async () => {
  const id = typeof route.query.id === 'string' ? route.query.id : null
  if (id) {
    try {
      await openForm(id)
    } catch {
      record.value.error = 'Could not open this form. Check the connection and try again.'
    }
  }
  if (!selectedPhaseId.value && schema.value.phases[0]) selectPhase(schema.value.phases[0])
})
</script>

<template>
  <ClientOnly>
    <div v-if="waitingForForm" class="px-6 py-10 text-sm" :class="record.error ? 'text-error' : 'text-muted'">
      {{ record.error ?? 'Loading form…' }}
    </div>
    <UContainer v-else class="py-6 space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <UInput v-model="schema.title" class="w-72" placeholder="Form title" />
          <UBadge variant="subtle" label="Builder" />
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span v-if="record.error" class="text-sm text-error">{{ record.error }}</span>
          <span v-else-if="record.savedAt" class="text-sm text-muted">
            Saved {{ new Date(record.savedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) }}
          </span>
          <UButton to="/forms" icon="i-lucide-arrow-left" label="My forms" color="neutral" variant="ghost" />
          <UButton icon="i-lucide-save" label="Save" :loading="record.saving" @click="save" />
          <UButton :to="record.id ? { path: '/preview', query: { id: record.id } } : '/preview'" icon="i-lucide-eye" label="Open preview" />
          <UButton color="neutral" variant="outline" icon="i-lucide-file-plus" label="New form" @click="newForm" />
        </div>
      </div>

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr]">
        <!-- Palette: sticks to the top of the window while the form scrolls -->
        <UCard class="lg:sticky lg:top-4 lg:self-start lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
          <template #header>
            <span class="font-medium">Field types</span>
          </template>
          <div class="space-y-4">
            <p class="text-xs text-muted">
              Adds a component to the selected step.
            </p>
            <div v-for="group in fieldTypeGroups" :key="group.group" class="space-y-1">
              <p class="text-xs font-medium uppercase tracking-wide text-muted">{{ group.label }}</p>
              <UButton
                v-for="type in group.types"
                :key="type.key"
                block
                color="neutral"
                variant="ghost"
                class="justify-start"
                :label="type.label"
                icon="i-lucide-plus"
                :disabled="!selectedStep"
                @click="addQuestion(type.key)"
              />
            </div>
          </div>
        </UCard>

        <div class="min-w-0 space-y-4">
          <!-- Tabs across the top: phases -->
          <div class="flex flex-wrap items-center gap-2">
            <UButton
              v-for="phase in schema.phases"
              :key="phase.id"
              :label="phase.title"
              :icon="phase.icon"
              :variant="selectedPhase?.id === phase.id ? 'solid' : 'outline'"
              :color="selectedPhase?.id === phase.id ? 'primary' : 'neutral'"
              @click="selectPhase(phase)"
            />
            <UButton icon="i-lucide-plus" color="neutral" variant="ghost" label="Add phase" @click="addPhase" />
          </div>

          <!-- Phase: its step cards stacked top to bottom (design: Frame 358, step builder) -->
          <div v-if="selectedPhase" class="flex flex-col gap-4 lg:flex-row lg:items-start">
          <section class="min-w-0 flex-1 overflow-hidden rounded-lg border border-[#a9a9a9] bg-white">
            <div class="flex flex-wrap items-center justify-between gap-2 px-5 pt-4">
              <div class="flex items-center gap-2">
                <UIcon :name="selectedPhase.icon" class="size-6" />
                <h2 class="text-2xl">{{ selectedPhase.title }}</h2>
              </div>
              <UButton
                icon="i-lucide-square-pen"
                label="Edit Phase"
                color="neutral"
                variant="outline"
                size="sm"
                :aria-expanded="isOpen(panelKey('phase-edit', selectedPhase.id))"
                @click="togglePanel(panelKey('phase-edit', selectedPhase.id))"
              />
              <UButton
                icon="i-lucide-braces"
                label="JSON"
                color="neutral"
                variant="outline"
                size="sm"
                :aria-expanded="isOpen(panelKey('phase-json', selectedPhase.id))"
                @click="togglePanel(panelKey('phase-json', selectedPhase.id))"
              />
            </div>

            <div
              v-if="isOpen(panelKey('phase-edit', selectedPhase.id))"
              class="mx-5 mt-3 grid grid-cols-1 gap-3 rounded-lg bg-[#f1f1f1] p-4 md:grid-cols-3"
            >
              <UFormField label="Phase title" class="md:col-span-2">
                <UInput v-model="selectedPhase.title" class="w-full" />
              </UFormField>
              <UFormField label="Icon (Lucide name)">
                <UInput v-model="selectedPhase.icon" class="w-full" placeholder="i-lucide-user" />
              </UFormField>
              <div class="md:col-span-3">
                <UButton
                  v-if="schema.phases.length > 1"
                  color="error"
                  variant="ghost"
                  icon="i-lucide-trash-2"
                  label="Delete phase"
                  @click="removePhase(selectedPhase.id)"
                />
              </div>
            </div>

            <!-- Step cards, stacked top to bottom. Each step has a plus above it, and any content at that point. -->
            <div class="space-y-4 p-5">
              <template v-for="(step, sIndex) in selectedPhase.steps" :key="step.id">
              <div class="flex justify-center">
                <UDropdownMenu :items="phaseMenu(selectedPhase, sIndex)">
                  <UButton icon="i-lucide-plus" color="neutral" variant="outline" size="xs" :aria-label="`Add above step ${sIndex + 1}`" />
                </UDropdownMenu>
              </div>
              <PhaseContentCard
                v-for="item in contentAt(selectedPhase, sIndex)"
                :key="item.question.id"
                :item="item"
                @remove="removePhaseContent(selectedPhase, item.question.id)"
              />
              <div
                class="flex flex-col gap-4 lg:flex-row lg:items-start"
              >
                <div
                  class="relative min-w-0 flex-1 rounded-lg border border-[#a9a9a9] bg-white"
                  :class="selectedStep?.id === step.id ? 'ring-1 ring-primary' : ''"
                  @click="selectStep(step)"
                >
                  <div class="flex items-center justify-between gap-2 px-4 pt-4">
                    <div class="flex items-center gap-2">
                      <UIcon :name="step.icon" class="size-6" />
                      <span class="text-xl">{{ step.title }}</span>
                    </div>
                    <UButton
                      icon="i-lucide-pencil"
                      color="neutral"
                      variant="ghost"
                      size="xs"
                      aria-label="Edit step"
                      :aria-expanded="isOpen(panelKey('step-edit', step.id))"
                      @click="togglePanel(panelKey('step-edit', step.id))"
                    />
                  </div>

                  <div
                    v-if="isOpen(panelKey('step-edit', step.id))"
                    class="mx-4 mt-3 grid grid-cols-1 gap-3 rounded-lg bg-[#f1f1f1] p-4 md:grid-cols-3"
                  >
                    <UFormField label="Step title">
                      <UInput v-model="step.title" class="w-full" />
                    </UFormField>
                    <UFormField label="Icon (Lucide name)">
                      <UInput v-model="step.icon" class="w-full" placeholder="i-lucide-list-checks" />
                    </UFormField>
                  </div>

                  <!-- Blue band holding the components -->
                  <div class="mx-5 my-4 space-y-3 bg-[#cae4ff] p-2">
                    <p v-if="step.questions.length === 0" class="py-6 text-center text-sm text-muted">
                      No components yet. Pick a field type on the left.
                    </p>

                    <!-- Components -->
                    <div
                      v-for="(question, index) in step.questions"
                      :key="question.id"
                      class="flex flex-col gap-3 lg:flex-row lg:items-start"
                    >
                      <div
                        class="relative min-w-0 flex-1 rounded-lg border border-[#a9a9a9] bg-white"
                      >
                        <div class="flex flex-wrap items-center justify-between gap-3 rounded-t-lg border-b border-[#dbe9f7] bg-[#f5faff] px-4 py-2">
                          <div class="flex flex-wrap items-center gap-4">
                            <span class="flex items-center gap-2 font-semibold">
                              <UIcon name="i-lucide-id-card" class="size-5" />
                              {{ fieldTypeMap[question.type]?.label ?? question.type }}
                            </span>
                            <UCheckbox v-if="!isDisplayOnly(question)" v-model="question.required" label="Required" />
                            <UCheckbox v-if="!isDisplayOnly(question)" v-model="question.inSummary" label="In summary" />
                          </div>
                          <div class="flex gap-1">
                            <UButton
                              icon="i-lucide-braces"
                              label="JSON"
                              color="neutral"
                              variant="ghost"
                              size="xs"
                              :aria-expanded="isOpen(panelKey('q-json', question.id))"
                              @click="togglePanel(panelKey('q-json', question.id))"
                            />
                            <UButton
                              icon="i-lucide-pencil"
                              color="neutral"
                              variant="ghost"
                              size="xs"
                              aria-label="Edit field"
                              :aria-expanded="isOpen(panelKey('q-edit', question.id))"
                              @click="togglePanel(panelKey('q-edit', question.id))"
                            />
                            <UButton icon="i-lucide-arrow-up" color="neutral" variant="ghost" size="xs" :disabled="index === 0" aria-label="Move up" @click="moveItem(step.questions, index, -1)" />
                            <UButton icon="i-lucide-arrow-down" color="neutral" variant="ghost" size="xs" :disabled="index === step.questions.length - 1" aria-label="Move down" @click="moveItem(step.questions, index, 1)" />
                            <UButton icon="i-lucide-trash-2" color="error" variant="ghost" size="xs" aria-label="Delete field" @click="removeQuestion(step, question.id)" />
                          </div>
                        </div>

                        <div class="space-y-3 p-4">
                          <!-- Parts editor for a component made of several answers -->
                          <div v-if="isOpen(panelKey('q-edit', question.id)) && question.parts.length && !isDisplayOnly(question)" class="space-y-3 rounded-lg bg-[#f1f1f1] p-4">
                            <div v-for="part in question.parts" :key="part.id" class="space-y-3 rounded-lg bg-white p-3">
                              <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
                                <UFormField label="Part label">
                                  <UInput v-model="part.label" class="w-full" />
                                </UFormField>
                                <UFormField label="Width">
                                  <USelect v-model="part.width" :items="widthItems" class="w-full" />
                                </UFormField>
                                <UFormField label="Input type">
                                  <USelect v-model="part.type" :items="partTypeItems" class="w-full" />
                                </UFormField>
                              </div>
                              <UFormField v-if="part.type === 'smart_select'" label="Options (one per line)">
                                <UTextarea
                                  :model-value="optionsText(part)"
                                  :rows="2"
                                  class="w-full"
                                  @update:model-value="(v: string) => setOptions(part, v)"
                                />
                              </UFormField>
                              <div class="flex items-center justify-between">
                                <div class="flex items-center gap-4">
                                  <UCheckbox v-model="part.required" label="Required" />
                                  <UCheckbox v-model="part.saved" label="Saved as an answer" />
                                </div>
                                <UButton
                                  icon="i-lucide-trash-2"
                                  color="error"
                                  variant="ghost"
                                  size="xs"
                                  label="Remove part"
                                  :disabled="question.parts.length <= 1"
                                  @click="removePart(question, part.id)"
                                />
                              </div>
                            </div>
                            <UButton icon="i-lucide-plus" label="Add part" color="neutral" variant="outline" size="sm" @click="addPart(question)" />
                          </div>

                          <!-- Edit form, opened with the pencil -->
                          <div v-if="isOpen(panelKey('q-edit', question.id)) && (!question.parts.length || isDisplayOnly(question))" class="space-y-3 rounded-lg bg-[#f1f1f1] p-4">
                            <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
                              <UFormField :label="question.type === 'declaration' ? 'Confirmation message' : isAlertBlock(question) ? 'Title' : isContent(question) ? 'Text' : 'Label'" class="md:col-span-2">
                                <UInput v-model="question.label" class="w-full" />
                              </UFormField>
                              <UFormField label="Width">
                                <USelect v-model="question.width" :items="widthItems" class="w-full" />
                              </UFormField>
                            </div>
                            <!-- Alert block: its message, shown under the title -->
                            <UFormField v-if="isAlertBlock(question)" label="Message">
                              <UTextarea v-model="question.message" :rows="3" class="w-full" />
                            </UFormField>
                            <!-- Declaration: its text, shown above the confirmation message -->
                            <UFormField v-if="question.type === 'declaration'" label="Declaration text">
                              <UTextarea v-model="question.declarationText" :rows="4" class="w-full" />
                            </UFormField>
                            <!-- Template: the values it displays, each a part. Templates have no placeholder. -->
                            <div v-if="isTemplate(question)" class="space-y-2 rounded-lg bg-white p-3">
                              <p class="text-sm font-semibold">Values the template displays</p>
                              <div v-for="part in question.parts" :key="part.id" class="flex items-center gap-2">
                                <UInput v-model="part.label" class="w-full" />
                                <UButton icon="i-lucide-trash-2" color="error" variant="ghost" size="xs" aria-label="Remove value" @click="removePart(question, part.id)" />
                              </div>
                              <UButton icon="i-lucide-plus" label="Add value" color="neutral" variant="outline" size="sm" @click="addPart(question)" />
                            </div>
                            <UFormField v-else-if="!isContent(question)" label="Placeholder or help text">
                              <UInput v-model="question.placeholder" class="w-full" />
                            </UFormField>
                            <UFormField
                              v-if="fieldTypeMap[question.type]?.hasOptions"
                              label="Options (one per line)"
                            >
                              <UTextarea
                                :model-value="optionsText(question)"
                                :rows="3"
                                class="w-full"
                                @update:model-value="(v: string) => setOptions(question, v)"
                              />
                            </UFormField>
                          </div>

                          <!-- Preview of the component as it appears in the design -->
                          <template v-else>
                            <!-- Parts of a component, side by side as in the design -->
                            <div v-if="question.parts.length && !isDisplayOnly(question)" class="grid grid-cols-1 gap-3 rounded-lg bg-[#f1f1f1] p-3 md:grid-cols-3">
                              <div v-for="part in question.parts" :key="part.id" class="space-y-1">
                                <p class="text-sm font-semibold">{{ part.label }}</p>
                                <div v-if="part.type === 'smart_select'" class="text-sm text-[#9a9a9a]">{{ part.options[0] ?? 'Select' }}</div>
                                <div v-else class="border-b border-[#6c6c6c] py-1 text-sm text-[#9a9a9a]">{{ part.placeholder || 'Placeholder' }}</div>
                              </div>
                            </div>
                            <UAlert
                              v-if="isAlertBlock(question)"
                              :title="question.label || 'Alert block'"
                              :description="question.message || undefined"
                              color="info"
                              variant="subtle"
                              icon="i-lucide-info"
                            />
                            <p v-else-if="!question.parts.length || isDisplayOnly(question)" class="font-semibold">{{ question.label || 'Untitled field' }}</p>
                            <ul v-if="isDisplayOnly(question) && question.parts.length" class="list-disc space-y-1 pl-5 text-sm">
                              <li v-for="part in question.parts" :key="part.id">{{ part.label }}</li>
                            </ul>
                            <ul v-if="fieldTypeMap[question.type]?.hasOptions" class="space-y-1">
                              <li
                                v-for="(option, oIndex) in question.options"
                                :key="oIndex"
                                class="flex items-center gap-2 rounded bg-[#f1f1f1] px-2 py-1 text-sm"
                              >
                                <span class="flex size-5 items-center justify-center rounded border border-[#8f8f8f] text-xs">{{ optionLetter(oIndex) }}</span>
                                {{ option }}
                              </li>
                            </ul>
                            <div
                              v-else-if="!isDisplayOnly(question) && !['checkbox', 'name'].includes(question.type)"
                              class="border-b border-[#6c6c6c] py-1 text-sm text-[#9a9a9a]"
                            >
                              {{ question.placeholder || 'Placeholder' }}
                            </div>
                          </template>

                          <!-- Component advanced settings: Hide when, Required when -->
                          <div class="border-t border-[#dbe9f7] pt-3">
                            <UButton
                              label="Advanced settings"
                              icon="i-lucide-settings"
                              color="neutral"
                              variant="ghost"
                              size="sm"
                              class="text-[#36424a]"
                              :aria-expanded="isOpen(panelKey('q-adv', question.id))"
                              @click="togglePanel(panelKey('q-adv', question.id))"
                            />
                            <div
                              v-if="isOpen(panelKey('q-adv', question.id))"
                              class="mt-2 space-y-3 border-l-2 border-[#1f1f1f] bg-[#f1f1f1] p-3"
                            >
                              <div class="rounded-[10px] border border-[#cdcdcd] bg-[#e9e9e9] p-3">
                                <ConditionEditor v-model="question.hideWhen" label="Hide when" :choices="conditionChoices(question)" />
                              </div>
                              <div class="rounded-[10px] border border-[#cdcdcd] bg-[#e9e9e9] p-3">
                                <ConditionEditor v-model="question.requiredWhen" label="Required when" :choices="conditionChoices(question)" />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <!-- Field JSON: beside the card on wide screens, below it on narrow ones -->
                      <pre
                        v-if="isOpen(panelKey('q-json', question.id))"
                        class="mx-4 mb-4 max-h-[70vh] overflow-auto rounded-md bg-elevated p-3 text-xs lg:sticky lg:top-4 lg:mx-0 lg:mb-0 lg:w-72 lg:shrink-0"
                      >{{ JSON.stringify(componentJson(question), null, 2) }}</pre>
                    </div>
                  </div>

                  <!-- Step footer: advanced settings and disable edit -->
                  <div class="space-y-3 border-t border-[#e5e5e5] px-4 py-3">
                    <div class="flex flex-wrap items-center gap-4">
                      <UButton
                        label="Advanced settings"
                        icon="i-lucide-settings"
                        color="neutral"
                        variant="ghost"
                        size="sm"
                        class="text-[#36424a]"
                        :aria-expanded="isOpen(panelKey('step-adv', step.id))"
                        @click="togglePanel(panelKey('step-adv', step.id))"
                      />
                      <UCheckbox v-model="step.disableEdit" label="Disable edit" />
                    </div>

                    <div v-if="isOpen(panelKey('step-adv', step.id))" class="space-y-4 rounded bg-[#f1f1f1] p-4">
                      <div class="flex flex-wrap items-center gap-3">
                        <UCheckbox v-model="step.optional" label="Optional (Enabled switch)" />
                        <UButton icon="i-lucide-arrow-up" color="neutral" variant="outline" size="xs" label="Move up" :disabled="sIndex === 0" @click="moveItem(selectedPhase.steps, sIndex, -1)" />
                        <UButton icon="i-lucide-arrow-down" color="neutral" variant="outline" size="xs" label="Move down" :disabled="sIndex === selectedPhase.steps.length - 1" @click="moveItem(selectedPhase.steps, sIndex, 1)" />
                        <UButton icon="i-lucide-trash-2" color="error" variant="ghost" size="xs" label="Delete step" :disabled="selectedPhase.steps.length <= 1" @click="removeStep(selectedPhase, step.id)" />
                      </div>

                      <div class="space-y-4">
                        <div class="rounded-[10px] border border-[#cdcdcd] bg-[#e9e9e9] p-3">
                          <ConditionEditor
                            v-model="step.lockedWhen"
                            label="Locked when"
                            :choices="stepChoices(step)"
                            :operators="stepLockOperators"
                            :value-options="stepLockValues"
                          />
                        </div>

                        <div class="space-y-3 rounded-[10px] border border-[#cdcdcd] bg-[#e9e9e9] p-3">
                          <p class="text-sm font-semibold text-[#36424a]">User step disabling</p>
                          <USwitch v-model="step.userCanDisable" label="Allow step disabling" />
                          <p class="text-xs text-muted">Lets the user remove this step from the sale.</p>
                          <UFormField v-if="step.userCanDisable" label="Reasons for disabling (one per line)">
                            <UTextarea
                              :model-value="step.disableReasons.join('\n')"
                              :rows="3"
                              class="w-full"
                              @update:model-value="(v: string) => setDisableReasons(step, v)"
                            />
                          </UFormField>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              </template>

              <PhaseContentCard
                v-for="item in contentAt(selectedPhase, selectedPhase.steps.length)"
                :key="item.question.id"
                :item="item"
                @remove="removePhaseContent(selectedPhase, item.question.id)"
              />

              <div class="flex justify-center">
                <UDropdownMenu :items="phaseMenu(selectedPhase)">
                  <UButton icon="i-lucide-plus" color="neutral" variant="outline" aria-label="Add step or content" />
                </UDropdownMenu>
              </div>
            </div>
          </section>
          <!-- Phase JSON: beside the phase on wide screens, below it on narrow ones -->
          <pre
            v-if="selectedPhase && isOpen(panelKey('phase-json', selectedPhase.id))"
            class="mx-4 mb-4 max-h-[70vh] overflow-auto rounded-md bg-elevated p-3 text-xs lg:sticky lg:top-4 lg:mx-0 lg:mb-0 lg:w-72 lg:shrink-0"
          >{{ JSON.stringify(selectedPhase && phaseJson(selectedPhase), null, 2) }}</pre>
          </div>
        </div>

      </div>
    </UContainer>
  </ClientOnly>
</template>
