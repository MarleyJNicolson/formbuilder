<script setup lang="ts">
import type { Answers, PhaseDef, QuestionDef, StepDef, StepState } from '~/utils/formSchema'
import {
  answerItems,
  contentAt,
  isDisplayOnly,
  isEmptyAnswer,
  isItemRequired,
  isQuestionRequired,
  isStepEnabled,
  isValidAnswer,
  missingRequired,
  phaseState,
  stepEditedKey,
  stepEnabledKey,
  stepSavedKey,
  stepSnapshot,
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
    // Keep the current form if the saved one cannot be loaded.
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
        if (isValidAnswer(item, answers.value[item.questionKey])) done++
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

// Typing into a step marks it as edited there, so it needs Save before it completes.
// A step that loads with valid answers (for example from a shared field) is complete with no Save.
function setAnswer(key: string, value: unknown, step?: StepDef) {
  const changes: Answers = { [key]: value }
  if (step) changes[stepEditedKey(step)] = true
  answers.value = { ...answers.value, ...changes }
}

function setStepEnabled(step: StepDef, on: boolean) {
  setAnswer(stepEnabledKey(step), on)
}

/** A locked or disabled step cannot be opened. */
function isClickable(step: StepDef): boolean {
  const state = stepState(step, flags.value)
  return state !== 'locked' && state !== 'disabled'
}

// Only one step is open at a time. Opening a step closes the others; an open step closes when clicked again.
function toggleOpen(step: StepDef) {
  if (!isClickable(step)) return
  if (openStepIds.value.includes(step.id)) {
    openStepIds.value = []
    editingStepIds.value = editingStepIds.value.filter(id => id !== step.id)
    return
  }
  openStepIds.value = [step.id]
  editingStepIds.value = []
}

// Edit Details opens the completed step for editing, and closes the others.
function startEdit(step: StepDef) {
  openStepIds.value = [step.id]
  editingStepIds.value = [step.id]
}

// Each step's message from its last Save, such as the answers still missing.
const stepMessages = ref<Record<string, string>>({})

// Save checks the step's required answers. Missing answers are named; a complete step closes.
function saveStep(step: StepDef) {
  const missing = missingRequired(step, answers.value)
  if (missing.length) {
    stepMessages.value = { ...stepMessages.value, [step.id]: `Complete ${missing.join(', ')} first.` }
    return
  }
  stepMessages.value = { ...stepMessages.value, [step.id]: '' }
  // Saving records the answers as they stand; the step is complete only while they match.
  setAnswer(stepSavedKey(step), stepSnapshot(step, answers.value))
  editingStepIds.value = editingStepIds.value.filter(id => id !== step.id)
  openStepIds.value = openStepIds.value.filter(id => id !== step.id)
}

// A message about missing answers goes once the answers change.
watch(answers, () => {
  stepMessages.value = {}
}, { deep: true })

function isEditing(step: StepDef): boolean {
  return editingStepIds.value.includes(step.id)
}

// The open step shows its body. Other steps show a summary (completed) or just their header.
function showBody(step: StepDef): boolean {
  return isClickable(step) && openStepIds.value.includes(step.id)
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
    missing.push(...missingRequired(step, answers.value))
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
            <template v-for="(step, index) in activePhase.steps" :key="step.id">
            <!-- Phase content at this point: titles and alert blocks, nothing to answer -->
            <PreviewField
              v-for="item in contentAt(activePhase, index)"
              :key="item.question.id"
              :question="item.question"
              :required="false"
              :model-value="undefined"
            />
            <UCard
              class="relative"
              :class="stepState(step, flags) === 'disabled' ? 'opacity-60' : stepState(step, flags) === 'locked' ? 'bg-elevated/60 text-dimmed' : ''"
              :ui="{ root: 'overflow-visible', header: 'px-5 py-4', body: 'px-5 py-4' }"
            >
              <!-- Timeline: the line down to the next step, then this step's node on it -->
              <span
                v-if="index < activePhase.steps.length - 1"
                class="absolute -left-10 top-12 -bottom-8 w-px -translate-x-1/2"
                :class="stepState(step, flags) === 'completed' ? 'bg-primary' : 'bg-border'"
              />
              <span
                class="absolute -left-10 top-4 z-10 flex size-8 -translate-x-1/2 items-center justify-center rounded-full text-sm font-semibold"
                :class="stepState(step, flags) === 'completed'
                  ? 'bg-primary text-inverted'
                  : stepState(step, flags) === 'in_progress'
                    ? 'border-2 border-primary bg-default text-primary'
                    : 'border border-default bg-default text-muted'"
              >
                <UIcon v-if="stepState(step, flags) === 'completed'" name="i-lucide-check" class="size-4" />
                <template v-else>{{ index + 1 }}</template>
              </span>
              <template #header>
                <div class="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    class="flex items-center gap-3 text-left"
                    :class="['locked', 'disabled'].includes(stepState(step, flags)) ? 'cursor-not-allowed' : 'cursor-pointer'"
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
                      v-if="isClickable(step) && (stepState(step, flags) !== 'completed' || openStepIds.includes(step.id))"
                      :icon="openStepIds.includes(step.id) ? 'i-lucide-x' : 'i-lucide-play'"
                      :label="openStepIds.includes(step.id) ? 'Close' : stepState(step, flags) === 'in_progress' ? 'Continue' : 'Start'"
                      color="primary"
                      variant="outline"
                      size="sm"
                      @click="toggleOpen(step)"
                    />
                    <UButton
                      v-if="stepState(step, flags) === 'completed' && !isEditing(step) && !openStepIds.includes(step.id) && !step.disableEdit"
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
                v-if="stepState(step, flags) === 'completed' && !isEditing(step) && !openStepIds.includes(step.id)"
                class="step-open grid grid-cols-2 gap-x-8 gap-y-4 text-sm md:grid-cols-4"
              >
                <div v-for="row in summaryFor(step)" :key="row.label">
                  <dt class="font-medium">{{ row.label }}</dt>
                  <dd class="text-muted">{{ row.value }}</dd>
                </div>
              </dl>

              <!-- Editing or in progress: components side by side where widths allow -->
              <template v-else-if="showBody(step)">
                <div class="step-open grid grid-cols-6 gap-x-6 gap-y-6">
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
                          @update:model-value="(v: unknown) => setAnswer(part.questionKey, v, step)"
                        />
                      </div>
                    </div>
                    <PreviewField
                      v-else
                      :question="question"
                      :required="isQuestionRequired(question, answers)"
                      :model-value="answers[question.questionKey]"
                      @update:model-value="(v: unknown) => setAnswer(question.questionKey, v, step)"
                    />
                  </div>
                </div>

                <p v-if="stepMessages[step.id]" class="mt-6 text-right text-sm text-error">{{ stepMessages[step.id] }}</p>
                <div class="mt-3 flex justify-end">
                  <UButton icon="i-lucide-save" label="Save" color="neutral" class="!bg-[#4f7294] !text-white hover:!bg-[#426184]" @click="saveStep(step)" />
                </div>
              </template>
            </UCard>
            </template>
            <!-- Content after the last step -->
            <PreviewField
              v-for="item in contentAt(activePhase, activePhase.steps.length)"
              :key="item.question.id"
              :question="item.question"
              :required="false"
              :model-value="undefined"
            />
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

<style>
/* A step's body eases open when it appears: it fades in and slides down a little. */
@keyframes step-open {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.step-open {
  animation: step-open 220ms ease-out both;
}

@media (prefers-reduced-motion: reduce) {
  .step-open {
    animation: none;
  }
}
</style>
