<script setup lang="ts">
import type { Answers, PhaseDef, QuestionDef, StepDef, StepState } from '~/utils/formSchema'
import {
  answerItems,
  isDisplayOnly,
  isEmptyAnswer,
  isItemRequired,
  isQuestionRequired,
  isStepEnabled,
  phaseState,
  stepEnabledKey,
  stepState,
  visibleQuestions,
  withStepFlags
} from '~/utils/formSchema'

const schema = useFormSchema()
const route = useRoute()

// Opening from the forms list loads the saved form. Opening without an id shows the form being edited.
onMounted(async () => {
  if (typeof route.query.id !== 'string') return
  try {
    await openForm(route.query.id)
  } catch {
    // Keep the sample if the saved form cannot be loaded.
  }
})

// Answers live only for this preview session; they are not saved.
const answers = ref<Answers>({})
// Answers plus step completion flags, so "Locked when" can wait for another step to finish.
const flags = computed(() => withStepFlags(schema.value.phases, answers.value))
const activePhaseId = ref<string | null>(null)
const openStepIds = ref<string[]>([])
const editingStepIds = ref<string[]>([])

// Tabs across the top are phases; the cards inside the active phase are steps.
const activePhase = computed<PhaseDef | undefined>(() =>
  schema.value.phases.find(p => p.id === activePhaseId.value) ?? schema.value.phases[0]
)
const activeIndex = computed(() => schema.value.phases.findIndex(p => p.id === activePhase.value?.id))
const nextPhase = computed<PhaseDef | undefined>(() => schema.value.phases[activeIndex.value + 1])

const stateLabel: Record<StepState, string> = {
  completed: 'Completed',
  in_progress: 'In progress',
  not_started: 'Not Started',
  locked: 'Locked',
  disabled: 'Disabled'
}

const stateColor: Record<StepState, 'success' | 'primary' | 'neutral'> = {
  completed: 'success',
  in_progress: 'primary',
  not_started: 'neutral',
  locked: 'neutral',
  disabled: 'neutral'
}

// Required questions across the active phase's enabled steps, for the progress bar.
const progress = computed(() => {
  let total = 0
  let done = 0
  for (const step of activePhase.value?.steps ?? []) {
    if (!isStepEnabled(step, answers.value)) continue
    for (const q of visibleQuestions(step, answers.value)) {
      for (const item of answerItems(q)) {
        if (!isItemRequired(q, item, answers.value)) continue
        total++
        if (!isEmptyAnswer(answers.value[item.questionKey])) done++
      }
    }
  }
  return { total, done, percent: total ? Math.round((done / total) * 100) : 0 }
})

const activePhaseDone = computed(() => !!activePhase.value && phaseState(activePhase.value, answers.value) === 'completed')

const summaryRows = computed(() => {
  const rows: { label: string, value: string }[] = []
  for (const step of activePhase.value?.steps ?? []) {
    if (!isStepEnabled(step, answers.value)) continue
    for (const q of visibleQuestions(step, answers.value)) {
      for (const item of answerItems(q)) {
        if (!item.inSummary) continue
        const raw = answers.value[item.questionKey]
        if (isEmptyAnswer(raw)) continue
        rows.push({ label: item.label, value: formatValue(item, raw) })
      }
    }
  }
  return rows
})

function formatValue(q: QuestionDef, value: unknown): string {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value)) return value.join(', ')
  return String(value)
}

function setAnswer(key: string, value: unknown) {
  answers.value = { ...answers.value, [key]: value }
}

function setStepEnabled(step: StepDef, on: boolean) {
  setAnswer(stepEnabledKey(step), on)
}

function toggleOpen(step: StepDef) {
  // A locked or disabled step cannot be opened.
  const state = stepState(step, flags.value)
  if (state === 'locked' || state === 'disabled') return
  openStepIds.value = openStepIds.value.includes(step.id)
    ? openStepIds.value.filter(id => id !== step.id)
    : [...openStepIds.value, step.id]
}

function startEdit(step: StepDef) {
  editingStepIds.value = [...editingStepIds.value, step.id]
}

function saveEdit(step: StepDef) {
  editingStepIds.value = editingStepIds.value.filter(id => id !== step.id)
}

function isEditing(step: StepDef): boolean {
  return editingStepIds.value.includes(step.id)
}

// In-progress steps and opened ones show their body; completed steps show a summary unless being edited.
function showBody(step: StepDef): boolean {
  const state = stepState(step, flags.value)
  if (state === 'disabled' || state === 'locked') return false
  if (state === 'completed') return isEditing(step)
  return state === 'in_progress' || openStepIds.value.includes(step.id)
}

function summaryFor(step: StepDef) {
  return visibleQuestions(step, answers.value)
    .flatMap(q => answerItems(q))
    .filter(item => !isEmptyAnswer(answers.value[item.questionKey]))
    .map(item => ({ label: item.label, value: formatValue(item, answers.value[item.questionKey]) }))
}

function columnClass(q: QuestionDef): string {
  // Templates always span the whole row.
  if (isDisplayOnly(q)) return 'md:col-span-6'
  if (q.width === 'third') return 'md:col-span-2'
  if (q.width === 'half') return 'md:col-span-3'
  return 'md:col-span-6'
}

const proceedMessage = ref('')

function proceed() {
  proceedMessage.value = ''
  const phase = activePhase.value
  if (!phase) return
  const missing: string[] = []
  for (const step of phase.steps) {
    if (!isStepEnabled(step, answers.value)) continue
    for (const q of visibleQuestions(step, answers.value)) {
      for (const item of answerItems(q)) {
        if (isItemRequired(q, item, answers.value) && isEmptyAnswer(answers.value[item.questionKey])) missing.push(item.label)
      }
    }
  }
  if (missing.length) {
    proceedMessage.value = `Complete ${missing.join(', ')} first.`
    return
  }
  if (nextPhase.value) activePhaseId.value = nextPhase.value.id
}

// Opens the first step that still needs answers, and closes the rest.
function resetOpenSteps() {
  const firstOpen = activePhase.value?.steps.find(s => {
    const state = stepState(s, flags.value)
    return state !== 'completed' && state !== 'disabled' && state !== 'locked'
  })
  openStepIds.value = firstOpen ? [firstOpen.id] : []
  editingStepIds.value = []
}

watch(activePhaseId, () => {
  proceedMessage.value = ''
  resetOpenSteps()
})

onMounted(() => {
  activePhaseId.value = schema.value.phases.find(p => phaseState(p, answers.value) !== 'completed')?.id ?? schema.value.phases[0]?.id ?? null
  resetOpenSteps()
})

const legalEntities = ['Drive Motor retail LTD', 'Vauxhall & Citroen', 'AB Motor Group']
const legalEntity = ref(legalEntities[0]!)
</script>

<template>
  <ClientOnly>
    <div class="min-h-screen bg-default">
      <!-- Header: legal entity, navigation, account -->
      <header class="itc-header text-white">
        <div class="mx-auto flex max-w-7xl items-center justify-between gap-6 px-6 py-4">
          <div class="flex items-center gap-6">
            <div class="flex h-10 w-10 items-center justify-center rounded-md bg-white/10 text-xs font-semibold">
              ITC
            </div>
            <div>
              <p class="text-xs opacity-80">Legal Entity</p>
              <USelect v-model="legalEntity" :items="legalEntities" size="sm" variant="none" class="text-white" />
            </div>
          </div>

          <nav class="hidden items-center gap-6 text-sm md:flex">
            <a href="#" class="border-r border-white/30 pr-6">Sales</a>
            <a href="#" class="border-r border-white/30 pr-6">Reports</a>
            <a href="#" class="pr-6">Control Panel</a>
          </nav>

          <div class="flex items-center gap-4 text-sm">
            <span class="flex items-center gap-2 opacity-90"><UIcon name="i-lucide-refresh-cw" /> Change Site</span>
            <span class="flex items-center gap-2"><UIcon name="i-lucide-user-circle" /> Signed-in user</span>
            <UButton to="/builder" variant="ghost" color="neutral" size="sm" icon="i-lucide-pencil" aria-label="Back to builder" />
          </div>
        </div>
      </header>

      <!-- Phase stepper: phases run left to right with a connecting line -->
      <div class="border-b border-default">
        <div class="mx-auto flex max-w-3xl items-start justify-between px-6 py-6">
          <template v-for="(phase, index) in schema.phases" :key="phase.id">
            <button
              type="button"
              class="flex cursor-pointer flex-col items-center gap-2 text-xs"
              @click="activePhaseId = phase.id"
            >
              <span
                class="flex size-7 items-center justify-center rounded-full border text-xs"
                :class="[
                  phaseState(phase, answers) === 'completed' ? 'border-primary bg-primary text-inverted' : '',
                  activePhase?.id === phase.id && phaseState(phase, answers) !== 'completed' ? 'border-primary text-primary' : '',
                  phaseState(phase, answers) === 'not_started' && activePhase?.id !== phase.id ? 'border-default text-muted' : ''
                ]"
              >
                <UIcon v-if="phaseState(phase, answers) === 'completed'" name="i-lucide-check" />
                <span v-else>{{ index + 1 }}</span>
              </span>
              <span :class="activePhase?.id === phase.id ? 'font-medium text-highlighted' : 'text-muted'">{{ phase.title }}</span>
            </button>
            <div v-if="index < schema.phases.length - 1" class="mt-3.5 h-px flex-1 bg-border" />
          </template>
        </div>
      </div>

      <div class="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-6 py-6 lg:grid-cols-[1fr_300px]">
        <!-- Active phase: its steps (cards) stacked top to bottom -->
        <main class="space-y-4">
          <h1 v-if="activePhase" class="border-b border-default pb-2 text-4xl font-semibold tracking-tight">{{ activePhase.title }}</h1>

          <template v-if="activePhase">
            <UCard
              v-for="step in activePhase.steps"
              :key="step.id"
              :class="stepState(step, flags) === 'disabled' ? 'opacity-60' : stepState(step, flags) === 'locked' ? 'bg-elevated/60 text-dimmed' : ''"
              :ui="{ header: 'px-5 py-4', body: 'px-5 py-4' }"
            >
              <template #header>
                <div class="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    class="flex items-center gap-3 text-left"
                    :class="stepState(step, flags) === 'locked' ? 'cursor-not-allowed' : ''"
                    @click="toggleOpen(step)"
                  >
                    <UIcon :name="step.icon" class="size-5" />
                    <span class="text-lg font-medium">{{ step.title }}</span>
                    <UBadge :label="stateLabel[stepState(step, flags)]" :color="stateColor[stepState(step, flags)]" variant="subtle" />
                  </button>

                  <div class="flex items-center gap-3">
                    <template v-if="step.optional">
                      <USwitch
                        :model-value="isStepEnabled(step, answers)"
                        @update:model-value="(v: boolean) => setStepEnabled(step, v)"
                      />
                      <span class="text-sm">Enabled<span class="text-error">*</span></span>
                    </template>
                    <UButton
                      v-if="stepState(step, flags) === 'completed' && !isEditing(step) && !step.disableEdit"
                      icon="i-lucide-square-pen"
                      label="Edit Details"
                      color="neutral"
                      variant="outline"
                      size="sm"
                      @click="startEdit(step)"
                    />
                  </div>
                </div>
              </template>

              <!-- Completed, not editing: read-only summary -->
              <dl
                v-if="stepState(step, flags) === 'completed' && !isEditing(step)"
                class="grid grid-cols-2 gap-x-8 gap-y-4 text-sm md:grid-cols-4"
              >
                <div v-for="row in summaryFor(step)" :key="row.label">
                  <dt class="font-medium">{{ row.label }}</dt>
                  <dd class="text-muted">{{ row.value }}</dd>
                </div>
              </dl>

              <!-- Editing or in progress: components side by side where widths allow -->
              <template v-else-if="showBody(step)">
                <div class="grid grid-cols-6 gap-x-6 gap-y-6">
                  <div
                    v-for="question in visibleQuestions(step, answers)"
                    :key="question.id"
                    class="col-span-6"
                    :class="columnClass(question)"
                  >
                    <!-- A component with parts (Title & Name) shows each part side by side in one panel -->
                    <div v-if="question.parts.length && !isDisplayOnly(question)" class="grid grid-cols-6 gap-x-6 gap-y-4 rounded-lg bg-elevated p-4">
                      <div v-for="part in question.parts" :key="part.id" class="col-span-6" :class="columnClass(part)">
                        <PreviewField
                          :question="part"
                          :required="isItemRequired(question, part, answers)"
                          :model-value="answers[part.questionKey]"
                          @update:model-value="(v: unknown) => setAnswer(part.questionKey, v)"
                        />
                      </div>
                    </div>
                    <PreviewField
                      v-else
                      :question="question"
                      :required="isQuestionRequired(question, answers)"
                      :model-value="answers[question.questionKey]"
                      @update:model-value="(v: unknown) => setAnswer(question.questionKey, v)"
                    />
                  </div>
                </div>

                <div v-if="isEditing(step)" class="mt-6 flex justify-end">
                  <UButton icon="i-lucide-save" label="Save Details" color="neutral" class="!bg-[#4f7294] !text-white hover:!bg-[#426184]" @click="saveEdit(step)" />
                </div>
              </template>
            </UCard>
          </template>
        </main>

        <!-- Sale Summary -->
        <aside class="lg:sticky lg:top-6 lg:self-start">
          <UCard>
            <h2 class="text-2xl font-semibold">Sale Summary</h2>
            <p class="mt-2 text-sm">
              Complete the {{ activePhase?.title.toLowerCase() ?? 'current' }} steps before moving to {{ nextPhase?.title.toLowerCase() ?? 'finish' }}.
            </p>

            <div class="mt-4 space-y-1">
              <UProgress :model-value="progress.percent" color="success" size="sm" />
              <p class="text-right text-xs text-muted">{{ progress.done }} of {{ progress.total }} tasks completed</p>
            </div>

            <USeparator class="my-4" />

            <dl v-if="summaryRows.length" class="grid grid-cols-2 gap-3 text-sm">
              <div v-for="row in summaryRows" :key="row.label">
                <dt class="text-xs text-muted">{{ row.label }}</dt>
                <dd class="font-medium">{{ row.value }}</dd>
              </div>
            </dl>
            <p v-else class="text-sm text-muted">Answers appear here as you complete the form.</p>

            <p v-if="proceedMessage" class="mt-4 text-sm text-error">{{ proceedMessage }}</p>

            <UButton
              block
              class="mt-6"
              trailing-icon="i-lucide-chevrons-right"
              icon="i-lucide-save"
              :color="activePhaseDone ? 'primary' : 'neutral'"
              :variant="activePhaseDone ? 'solid' : 'subtle'"
              :disabled="!activePhaseDone && !nextPhase"
              :label="`proceed to ${nextPhase?.title.toLowerCase() ?? 'finish'}`"
              @click="proceed"
            />
          </UCard>
        </aside>
      </div>
    </div>
  </ClientOnly>
</template>
