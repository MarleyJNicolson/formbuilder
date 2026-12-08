// Model for the ITC form builder, following the Figma document:
//   phases  = the tabs across the top (Quick Start, Qualify, Handover)
//   steps   = the cards inside a phase (Deal Approach and Type, Welcome, ...). In the tech doc each is a SalesStep.
//   questions = the components inside a step (Title & Name, Input, Radio, ...)
// Field types are the palette in the Figma document (frame "DisplayTypes"): Components, Smart components and Templates.

export type FieldGroupKey = 'content' | 'components' | 'smart' | 'templates'
export type ColumnWidth = 'full' | 'half' | 'third'

export interface FieldTypeDef {
  key: string
  label: string
  group: FieldGroupKey
  unit?: string
  /** Field takes a list of choices (one per line in the builder). */
  hasOptions?: boolean
  /** Template: shows its text and takes no answer. */
  displayOnly?: boolean
}

export interface FieldTypeGroup {
  group: FieldGroupKey
  label: string
  types: FieldTypeDef[]
}

export const fieldTypeGroups: FieldTypeGroup[] = [
  {
    // Content is shown to the user but takes no answer.
    group: 'content',
    label: 'Content',
    types: [
      { key: 'content_title', label: 'Title', group: 'content', displayOnly: true },
      { key: 'content_alert', label: 'Alert block', group: 'content', displayOnly: true }
    ]
  },
  {
    group: 'components',
    label: 'Components',
    types: [
      { key: 'name', label: 'Title & Name', group: 'components' },
      { key: 'email', label: 'Email', group: 'components' },
      { key: 'phone', label: 'Phone Number', group: 'components' },
      { key: 'currency', label: 'Numbers & Currency', group: 'components', unit: '£' },
      { key: 'smart_select', label: 'Select', group: 'components', hasOptions: true },
      { key: 'text', label: 'Input', group: 'components' },
      { key: 'radio', label: 'Radio', group: 'components', hasOptions: true },
      { key: 'checkbox', label: 'Checkbox', group: 'components' }
    ]
  },
  {
    group: 'smart',
    label: 'Smart components',
    types: [
      { key: 'vehicle_lookup', label: 'Vehicle Lookup', group: 'smart' },
      { key: 'franchise_lookup', label: 'Franchise Lookup', group: 'smart' },
      { key: 'product_carousel', label: 'Product Carousel', group: 'smart' },
      { key: 'address_lookup', label: 'Address lookup', group: 'smart' }
    ]
  },
  {
    group: 'templates',
    label: 'Templates',
    types: [
      { key: 'template_vehicle_lookup', label: 'Vehicle registration', group: 'templates' },
      { key: 'template_finance_steps', label: 'Finance Steps', group: 'templates', displayOnly: true },
      { key: 'template_selected_finance', label: 'selected finance', group: 'templates' },
      { key: 'template_telesales_declaration', label: 'Telesales declaration', group: 'templates' }
    ]
  }
]

// Step-level templates from the design. They are understood for the steps that use them,
// but are not offered in the side panel.
const hiddenFieldTypes: FieldTypeDef[] = [
  // Components in the design's examples that the palette does not offer.
  { key: 'declaration', label: 'Declaration', group: 'components' }
]

export const fieldTypeMap: Record<string, FieldTypeDef> = Object.fromEntries(
  [...fieldTypeGroups.flatMap(g => g.types), ...hiddenFieldTypes].map(t => [t.key, t])
)

/** A template shows its text and takes no answer, so it is never required and never counted. */
export function isDisplayOnly(question: Pick<QuestionDef, 'type'>): boolean {
  return fieldTypeMap[question.type]?.displayOnly === true
}

/** Content is shown to the user and takes no answer: a Title or an Alert block. */
export function isContent(question: Pick<QuestionDef, 'type'>): boolean {
  return fieldTypeMap[question.type]?.group === 'content'
}

export function isAlertBlock(question: Pick<QuestionDef, 'type'>): boolean {
  return question.type === 'content_alert'
}

export type ConditionOperator = 'equals' | 'not_equals' | 'empty'

/** A step's status as the user sees it. Step "Locked when" conditions compare against these. */
export const stepStatuses = ['Not started', 'In progress', 'Completed'] as const

export interface Condition {
  questionKey: string
  operator: ConditionOperator
  value: string
}

/** One thing a condition can refer to: a question's key, or a step's id. */
export interface ConditionChoice {
  value: string
  label: string
}

export interface QuestionDef {
  id: string
  type: string
  questionKey: string
  label: string
  placeholder: string
  required: boolean
  inSummary: boolean
  /** Column width when shown next to other questions in the same step. */
  width: ColumnWidth
  /** Choices, one per line in the builder. */
  options: string[]
  /** Hidden when every condition in the list holds. An empty list never hides the question. */
  hideWhen: Condition[]
  /** Required when every condition in the list holds. */
  requiredWhen: Condition[]
  /**
   * A component made of several answers, such as Title & Name. Each part is answered
   * and shown like a question. Empty for an ordinary component.
   */
  parts: QuestionDef[]
  /** A declaration's text, shown above its confirmation message (the label). Empty for other components. */
  declarationText: string
  /** An alert block's message, shown under its title (the label). Empty for other components. */
  message: string
  /**
   * A part of a component is saved as an answer. Unsaved parts only help the user fill in
   * the saved ones, such as the search in Vehicle Lookup that fills Make and Model.
   */
  saved: boolean
}

/** A card inside a phase. The tech doc calls it a SalesStep. */
export interface StepDef {
  id: string
  title: string
  icon: string
  /** Optional steps get an Enabled switch; the user can turn them off. */
  optional: boolean
  /** Advanced settings: "Disable edit", which hides Edit Details once the step is complete. */
  disableEdit: boolean
  /** Advanced settings: "Allow step disabling", which lets the user remove the step from the sale. */
  userCanDisable: boolean
  /** Reasons offered when the user disables the step. */
  disableReasons: string[]
  /** Advanced settings: "Locked when" every condition in the list holds, for example another step is not complete. */
  lockedWhen: Condition[]
  questions: QuestionDef[]
}

/**
 * Content across a phase (a title or an alert block). Its position is the index of the step it sits above;
 * a position equal to the number of steps puts it after the last step.
 */
export interface PhaseContent {
  position: number
  question: QuestionDef
}

/** A tab across the top of the journey: Quick Start, Qualify, Handover. */
export interface PhaseDef {
  id: string
  title: string
  icon: string
  content?: PhaseContent[]
  steps: StepDef[]
}

export interface FormSchema {
  title: string
  phases: PhaseDef[]
}

export type Answers = Record<string, unknown>

/** A step's state while the user fills it in. */
export type StepState = 'disabled' | 'locked' | 'completed' | 'in_progress' | 'not_started'
/** A phase's state, from its steps. */
export type PhaseState = 'completed' | 'in_progress' | 'not_started'

export function newId(): string {
  return Math.random().toString(36).slice(2, 10)
}

/** Turns a label into a stable snake_case key, suffixed so keys never collide. */
export function makeQuestionKey(label: string, id: string): string {
  const base = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40)
  return `${base || 'question'}_${id.slice(0, 4)}`
}

export function makeQuestion(type: string, label?: string): QuestionDef {
  const id = newId()
  const text = label ?? fieldTypeMap[type]?.label ?? type
  return {
    id,
    type,
    questionKey: makeQuestionKey(text, id),
    label: text,
    placeholder: '',
    required: false,
    inSummary: true,
    width: 'full',
    options: fieldTypeMap[type]?.hasOptions ? ['Option 1', 'Option 2'] : [],
    hideWhen: [],
    requiredWhen: [],
    saved: true,
    declarationText: '',
    message: '',
    // Title & Name starts with three parts: a title choice and two name inputs.
    parts: type === 'name'
      ? [makeQuestion('smart_select', 'Title'), makeQuestion('text', 'First Name'), makeQuestion('text', 'Second Name')]
      : []
  }
}

/** A new step (card) inside a phase. */
export function makeStep(title = 'New step'): StepDef {
  return {
    id: newId(),
    title,
    icon: 'i-lucide-circle',
    optional: false,
    disableEdit: false,
    userCanDisable: false,
    disableReasons: [],
    lockedWhen: [],
    questions: []
  }
}

/** The content that sits above the step at this index, in the order it was added. */
export function contentAt(phase: PhaseDef, position: number): PhaseContent[] {
  return (phase.content ?? []).filter(item => item.position === position)
}

/** A new phase (tab). It starts with one step so the tab is never empty. */
export function makePhase(title = 'New phase'): PhaseDef {
  return { id: newId(), title, icon: 'i-lucide-circle', content: [], steps: [makeStep('Step 1')] }
}

function sampleQuestion(type: string, label: string, options: string[] = [], extra: Partial<QuestionDef> = {}): QuestionDef {
  const q = makeQuestion(type, label)
  q.options = options
  Object.assign(q, extra)
  return q
}

/**
 * Sample journey from the old Cladia app, following the SalesFlowItemCreation cards in
 * Frame 358. Three phases (tabs), four steps (cards) each, and the components the builder
 * shows in each card, in the same order. Qualify and Handover repeat some customer and
 * vehicle inputs. They share question keys with Quick Start, so an answer given once carries across.
 */
/** A new, empty form: one phase with one step, and no content. */
export function emptySchema(): FormSchema {
  return { title: 'New form', phases: [makePhase('Phase 1')] }
}

export function defaultSchema(): FormSchema {
  const card = (title: string, icon: string, questions: QuestionDef[], optional = false): StepDef => {
    const s = makeStep(title)
    s.icon = icon
    s.optional = optional
    s.questions = questions
    return s
  }

  // Advanced settings on a component: Hide when / Required when conditions.
  const approachNotFaceToFace = (): Condition => ({ questionKey: 'approach', operator: 'not_equals', value: 'Face-to-face' })
  const notCommercial = (): Condition => ({ questionKey: 'customer_type', operator: 'not_equals', value: 'Commercial' })
  const isCommercial = (): Condition => ({ questionKey: 'customer_type', operator: 'equals', value: 'Commercial' })

  const statutoryRights = (): QuestionDef => sampleQuestion(
    'declaration',
    'Please confirm that you have provided the customer with details of their statutory rights, and they have confirmed they will consider these before proceeding',
    [],
    {
      required: true,
      inSummary: false,
      questionKey: 'part_exchange_rights',
      hideWhen: [approachNotFaceToFace()],
      // The two text inputs of the Declaration component in the Part Exchange design.
      declarationText: 'If you have a part exchange vehicle with outstanding finance, under Financial Conduct Authority (FCA) rules, we must make you aware that Section 99 of the Consumer Credit Act 1974 sets out the circumstances in which you can voluntarily terminate a regulated Hire Purchase (HP), Conditional Sale or Personal Contract Purchase (PCP) agreement.\n\nPlease note these rights are not applicable to personal loans.\n\nThis covers both new and used vehicles. Details of how this right can be triggered can be found by contacting your existing vehicle finance provider.'
    }
  )

  // Title & Name is one component holding three answers: Title, First Name and Second Name.
  const nameComponent = (): QuestionDef => {
    const q = makeQuestion('name', 'Title & Name')
    const [title, first, last] = q.parts
    Object.assign(title!, { questionKey: 'title', label: 'Title', width: 'third', options: ['Mr', 'Mrs', 'Miss', 'Ms', 'Dr'] })
    Object.assign(first!, { questionKey: 'first_name', label: 'First Name', width: 'third' })
    Object.assign(last!, { questionKey: 'last_name', label: 'Second Name', width: 'third' })
    return q
  }

  // Customer Details (Quick Start and Qualify use the same components).
  const customerFields = (): QuestionDef[] => [
    nameComponent(),
    sampleQuestion('text', 'Company name', [], { width: 'half', required: true, questionKey: 'company_name', hideWhen: [notCommercial()] }),
    sampleQuestion('smart_select', 'Company Type', ['Option A', 'Option B'], { width: 'half', required: true, questionKey: 'company_type', hideWhen: [notCommercial()] }),
    sampleQuestion('radio', 'How should we provide important finance information', ['Post', 'Email'], { required: true, questionKey: 'contact_method' }),
    sampleQuestion('email', 'Email', [], {
      questionKey: 'email',
      requiredWhen: [{ questionKey: 'contact_method', operator: 'equals', value: 'Email' }]
    }),
    sampleQuestion('radio', 'Vulnerable customer', ['Yes', 'No'], {
      placeholder: 'Let us know if you require any additional support',
      questionKey: 'vulnerable_customer',
      hideWhen: [isCommercial()]
    })
  ]

  // Vehicle of Interest is the Vehicle Lookup smart component. It has three inputs but saves two
  // values: the search only fills Make and Model, so it is not saved (design frame 2:37386).
  const vehicleFields = (): QuestionDef[] => [
    sampleQuestion('vehicle_lookup', 'Vehicle Lookup', [], {
      questionKey: 'vehicle',
      parts: [
        { label: 'Find your vehicle', key: 'vehicle_search', type: 'text', options: [], required: false, saved: false },
        { label: 'Make', key: 'make', type: 'smart_select', options: ['BMW', 'Audi', 'Ford'], required: true, saved: true },
        { label: 'Model', key: 'model', type: 'smart_select', options: ['114D URBAN', 'A3', 'Focus'], required: true, saved: true }
      ].map(part => ({
        ...makeQuestion(part.type, part.label),
        questionKey: part.key,
        options: part.type === 'smart_select' ? part.options : [],
        required: part.required,
        saved: part.saved
      }))
    })
  ]

  // Selected finance is a template that takes answers: each part is answered like a question.
  // The parts follow the design's "Template - selected finance" block.
  const financeFields = (): QuestionDef[] => [
    sampleQuestion('template_selected_finance', 'Selected finance', [], {
      questionKey: 'selected_finance',
      hideWhen: [approachNotFaceToFace()],
      parts: [
        { label: 'Selected finance', key: 'finance_product', type: 'smart_select', options: ['Option 1', 'Option 2'] },
        { label: 'With provider', key: 'finance_provider', type: 'smart_select', options: ['Option 1', 'Option 2'] },
        { label: 'What is the APR?', key: 'finance_apr', type: 'text', options: [] },
        { label: 'What is the rate type?', key: 'finance_rate_type', type: 'smart_select', options: ['Option 1', 'Option 2'] },
        { label: 'Was the finance application declined by any finance providers?', key: 'finance_declined', type: 'radio', options: ['Yes', 'No'] }
      ].map(part => ({ ...makeQuestion(part.type, part.label), questionKey: part.key, options: part.options, required: true }))
    })
  ]

  // Telesales declaration is the second Welcome page, for sales by telephone. Each Yes/No
  // question is a part of the template, answered in turn (design frames 2:37384 and 2:37601).
  const telesalesDeclaration = (): QuestionDef => sampleQuestion('template_telesales_declaration', 'Telesales declaration', [], {
    questionKey: 'telesales_declaration',
    hideWhen: [{ questionKey: 'approach', operator: 'equals', value: 'Face-to-face' }],
    parts: [
      { label: 'Firstly, I should make you aware that all calls are recorded for training and monitoring purposes. Is that okay with you?', key: 'calls_recorded' },
      { label: "Before we go any further, for your protection our finance products are regulated by the Financial Conduct Authority. Is it okay if I keep to the abbreviated version of the Financial Conduct Authority's requirements?", key: 'fca_abbreviated' },
      { label: 'Are you happy to proceed?', key: 'happy_to_proceed' }
    ].map(part => ({
      ...makeQuestion('radio', part.label),
      questionKey: part.key,
      options: ['Yes', 'No'],
      required: true,
      saved: true
    }))
  })

  // Quick Start (phase)
  const quick = makePhase('Quick Start')
  quick.icon = 'i-lucide-zap'
  quick.steps = [
    card('Deal Approach and Type', 'i-lucide-git-fork', [
      sampleQuestion('radio', 'Approach', ['Face-to-face', 'By telephone'], { required: true, inSummary: true, questionKey: 'approach' }),
      sampleQuestion('radio', 'Customer type', ['Retail / sole trader', 'Commercial'], { required: true, inSummary: true, questionKey: 'customer_type' }),
      sampleQuestion('smart_select', 'Franchise', ['Option 1', 'Option 2'], { placeholder: 'Select', questionKey: 'franchise' })
    ]),
    card('Welcome', 'i-lucide-play-circle', [
      sampleQuestion('checkbox', 'I confirm I have presented the video to the customer in full', [], { required: true, questionKey: 'video_presented', hideWhen: [approachNotFaceToFace()] }),
      sampleQuestion('checkbox', 'We will only use your data in line with our privacy policy', [], { required: true, questionKey: 'privacy_policy', hideWhen: [approachNotFaceToFace()] }),
      telesalesDeclaration()
    ]),
    card('Customer details', 'i-lucide-user', customerFields()),
    card('Vehicle of Interest', 'i-lucide-car', vehicleFields())
  ]

  // Qualify (phase)
  const qualify = makePhase('Qualify')
  qualify.icon = 'i-lucide-list-checks'
  qualify.steps = [
    card('Customer Details', 'i-lucide-user', customerFields()),
    card('Vehicle of Interest', 'i-lucide-car', vehicleFields()),
    card('Part Exchange with Outstanding Finance', 'i-lucide-repeat', [
      statutoryRights()
    ], true),
    // The step is the Finance Steps template from the design, which has no answers of its own in the sample.
    card('Finance Eligibility & Suitability', 'i-lucide-credit-card', [
      sampleQuestion('template_finance_steps', 'Finance Steps', [], { questionKey: 'finance_steps' })
    ], true)
  ]

  // Handover (phase)
  const handover = makePhase('Handover')
  handover.icon = 'i-lucide-handshake'
  handover.steps = [
    card('Customer Confirmation', 'i-lucide-user-check', [
      nameComponent(),
      sampleQuestion('email', 'Email', [], { questionKey: 'email' }),
      sampleQuestion('phone', 'Telephone Number', [], { width: 'half', questionKey: 'telephone' }),
      sampleQuestion('phone', 'Mobile Number', [], { width: 'half', questionKey: 'mobile' }),
      sampleQuestion('address_lookup', 'Address', [], { questionKey: 'address' }),
      sampleQuestion('radio', 'Vulnerable customer', ['Yes', 'No'], { questionKey: 'vulnerable_customer' }),
      sampleQuestion('checkbox', 'Please confirm that you have made the customer aware of the following information: Please note that if you have provided an email address, you will receive an email from ITC Compliance with a link to your secure portal. Alternatively, this documentation will be printed and provided to you.', [], { required: true, questionKey: 'customer_aware_info' })
    ]),
    card('Vehicle Confirmation', 'i-lucide-car-front', [
      sampleQuestion('currency', 'Invoice price', [], { width: 'half', questionKey: 'invoice_price' }),
      sampleQuestion('radio', 'Is the vehicle using a private plate?', ['Yes', 'No'], { required: true, questionKey: 'private_plate' }),
      sampleQuestion('text', 'Private VRN', [], {
        required: true,
        questionKey: 'private_vrn',
        hideWhen: [{ questionKey: 'private_plate', operator: 'equals', value: 'Yes' }]
      }),
      // The values the template displays once the registration is looked up.
      sampleQuestion('template_vehicle_lookup', 'Please ensure that only a valid UK registration number is added at this step. We use the number plate to look up key information for the vehicle. If the registration number is not known at this time, please do not proceed.', [], {
        questionKey: 'vrn_note',
        parts: ['Make', 'Model', 'Colour'].map(label => ({ ...makeQuestion('text', label), questionKey: `${label.toLowerCase()}_v` }))
      })
    ]),
    card('Part Exchange Confirmation', 'i-lucide-arrow-left-right', [statutoryRights()], true),
    card('Finance Confirmation', 'i-lucide-receipt', [
      ...financeFields(),
      sampleQuestion('radio', 'After reviewing your finance documentation and the repayment schedule, are you happy that you will be able to afford these repayments without undue financial hardship now and into the future?', ['Yes', 'No'], { questionKey: 'affordability' }),
      sampleQuestion('radio', 'Will you be providing any additional separate loans to cover Accessories, Value Added Products (VAPs), Insurance or Negative Equity?', ['Yes', 'No'], { questionKey: 'additional_loans' }),
      sampleQuestion('checkbox', 'Please note the type of finance product for which the application is made may be changed during the application process by the finance company. Where it does change, you will be notified and provided with all relevant documentation before commitment', [], { required: true, questionKey: 'decl_product_change' }),
      sampleQuestion('checkbox', 'Please refer to the finance agreement for details of the additional fee(s) that will be charged per mile in excess of your annual mileage allowance', [], { required: true, questionKey: 'decl_mileage_fees' }),
      sampleQuestion('checkbox', 'Please note that decreasing your deposit to fund optional add-on insurance products or services will lead to increased monthly payments and overall interest paid on your finance agreement', [], { required: true, questionKey: 'decl_deposit' })
    ], true)
  ]

  return { title: 'Sales journey', phases: [quick, qualify, handover] }
}

export function isEmptyAnswer(value: unknown): boolean {
  if (value === null || value === undefined) return true
  if (typeof value === 'string') return value.trim() === ''
  if (Array.isArray(value)) return value.length === 0
  return false
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const phonePattern = /^\+?[\d\s()-]+$/

/** True when the answer is present and in the right form for its component: an email, a phone number, an amount, or a ticked box. */
export function isValidAnswer(item: QuestionDef, value: unknown): boolean {
  if (isEmptyAnswer(value)) return false
  switch (item.type) {
    case 'email':
      return typeof value === 'string' && emailPattern.test(value.trim())
    case 'phone':
      return typeof value === 'string' && phonePattern.test(value.trim()) && value.replace(/\D/g, '').length >= 7
    case 'currency': {
      const cleaned = String(value).replace(/[£,\s]/g, '')
      const amount = typeof value === 'number' ? value : Number(cleaned)
      return cleaned !== '' && Number.isFinite(amount) && amount >= 0
    }
    case 'checkbox':
    case 'declaration':
      return value === true
    default:
      return true
  }
}

/** Yes/No answers are stored as booleans, so they compare as "yes" / "no". Matching ignores case. */
function normaliseAnswer(answer: unknown): string {
  if (answer === true) return 'yes'
  if (answer === false) return 'no'
  if (answer === undefined || answer === null) return ''
  return String(answer).trim().toLowerCase()
}

/** Evaluates a condition against the current answers. A null condition is never met. */
export function conditionMet(condition: Condition | null, answers: Answers): boolean {
  if (!condition || !condition.questionKey) return false
  const answer = answers[condition.questionKey]
  const text = normaliseAnswer(answer)
  const expected = condition.value.trim().toLowerCase()
  switch (condition.operator) {
    case 'equals':
      return text === expected
    case 'not_equals':
      return text !== expected
    case 'empty':
      return isEmptyAnswer(answer)
  }
  return false
}

/** Every condition in the list must hold. An empty list never holds, so it changes nothing. */
export function allConditionsMet(conditions: Condition[], answers: Answers): boolean {
  return conditions.length > 0 && conditions.every(c => conditionMet(c, answers))
}

/** The answerable items of a component: its parts, or the component itself when it has none. */
export function answerItems(question: QuestionDef): QuestionDef[] {
  // A template's parts are the values it displays, not answers, so it has none to collect.
  if (isDisplayOnly(question)) return []
  // Parts saved before the flag existed have no value, so only an explicit false leaves a part out.
  return question.parts.length ? question.parts.filter(part => part.saved !== false) : [question]
}

/** The answer keys a component stores its values under, one per answerable item. */
export function answerKeys(question: QuestionDef): string[] {
  return answerItems(question).map(item => item.questionKey)
}

/** An item is required by its own flag, by its component's flag, or by the component's Required when conditions. Templates are never required. */
export function isItemRequired(question: QuestionDef, item: QuestionDef, answers: Answers): boolean {
  if (isDisplayOnly(item)) return false
  return item.required || question.required || allConditionsMet(question.requiredWhen, answers)
}

export function isQuestionHidden(question: QuestionDef, answers: Answers): boolean {
  return allConditionsMet(question.hideWhen, answers)
}

export function isQuestionRequired(question: QuestionDef, answers: Answers): boolean {
  return isItemRequired(question, question, answers)
}

/**
 * A step's Locked when conditions. Each one compares another step's status (Not started, In progress,
 * Completed) with its value. Every condition must hold for the step to be locked.
 */
export function isStepLocked(step: StepDef, answers: Answers): boolean {
  return step.lockedWhen.length > 0 && step.lockedWhen.every(c => stepStatusMet(c, answers))
}

/** Reads the status flag that withStepFlags stores for the step named by the condition. */
function stepStatusMet(condition: Condition, answers: Answers): boolean {
  const status = normaliseAnswer(answers[stepStatusKey(condition.questionKey)])
  const expected = normaliseAnswer(condition.value)
  return condition.operator === 'not_equals' ? status !== expected : status === expected
}

export function stepEnabledKey(step: StepDef): string {
  return `__enabled_${step.id}`
}

/** Optional steps default to on until the user switches them off. */
export function isStepEnabled(step: StepDef, answers: Answers): boolean {
  if (!step.optional) return true
  return answers[stepEnabledKey(step)] !== false
}

export function visibleQuestions(step: StepDef, answers: Answers): QuestionDef[] {
  return step.questions.filter(q => !isQuestionHidden(q, answers))
}

/** How far through its required answers a step is, ignoring its own lock and enabled switch. */
/** True when every required answer in the step's visible questions has a value. */
export function requiredAnswered(step: StepDef, answers: Answers): boolean {
  const questions = visibleQuestions(step, answers)
  const required = questions.flatMap(q => answerItems(q).filter(item => isItemRequired(q, item, answers)))
  return required.length > 0 && required.every(item => isValidAnswer(item, answers[item.questionKey]))
}

/** Labels of the visible required items that have no valid value yet. Save and Proceed name these. */
export function missingRequired(step: StepDef, answers: Answers): string[] {
  return visibleQuestions(step, answers).flatMap(q =>
    answerItems(q)
      .filter(item => isItemRequired(q, item, answers) && !isValidAnswer(item, answers[item.questionKey]))
      .map(item => item.label)
  )
}

/**
 * A step is complete once its required answers are valid. A step that loads with valid answers is complete.
 * A step the user typed into also needs Save, and any change after Save makes it in progress again.
 */
export function stepProgress(step: StepDef, answers: Answers): 'completed' | 'in_progress' | 'not_started' {
  const questions = visibleQuestions(step, answers)
  if (requiredAnswered(step, answers)) {
    if (answers[stepSavedKey(step)] === stepSnapshot(step, answers)) return 'completed'
    return answers[stepEditedKey(step)] ? 'in_progress' : 'completed'
  }
  const anyAnswer = questions.some(q => answerKeys(q).some(key => !isEmptyAnswer(answers[key])))
  return anyAnswer ? 'in_progress' : 'not_started'
}

export function stepState(step: StepDef, answers: Answers): StepState {
  if (!isStepEnabled(step, answers)) return 'disabled'
  if (isStepLocked(step, answers)) return 'locked'
  return stepProgress(step, answers)
}

/** A phase is complete when every enabled step in it is complete. */
export function phaseState(phase: PhaseDef, answers: Answers): PhaseState {
  const active = phase.steps.filter(s => isStepEnabled(s, answers))
  if (active.length > 0 && active.every(s => stepProgress(s, answers) === 'completed')) return 'completed'
  const anyAnswer = active.some(s => stepProgress(s, answers) !== 'not_started')
  return anyAnswer ? 'in_progress' : 'not_started'
}

export function stepStatusKey(stepId: string): string {
  return `__step_${stepId}_status`
}

/** Holds the snapshot a step was saved with. */
export function stepSavedKey(step: StepDef): string {
  return `__step_${step.id}_saved`
}

/** Set once the user has typed into the step. Such a step needs Save before it completes. */
export function stepEditedKey(step: StepDef): string {
  return `__step_${step.id}_edited`
}

/** The step's answers as one string, so a save can tell whether the answers have changed since. */
export function stepSnapshot(step: StepDef, answers: Answers): string {
  const keys = step.questions.flatMap(q => answerKeys(q)).sort()
  return JSON.stringify(keys.map(k => [k, answers[k] ?? null]))
}

/** A step's status from its answers: Completed when its required answers are done, In progress when started, else Not started. */
export function stepStatusLabel(step: StepDef, answers: Answers): (typeof stepStatuses)[number] {
  const progress = stepProgress(step, answers)
  if (progress === 'completed') return 'Completed'
  return progress === 'in_progress' ? 'In progress' : 'Not started'
}

/**
 * Answers plus a status flag for every step. Step "Locked when" conditions read these flags.
 * Statuses come from the answers alone, so a lock never changes another step's status.
 */
export function withStepFlags(phases: PhaseDef[], answers: Answers): Answers {
  const flags: Answers = {}
  for (const phase of phases) {
    for (const step of phase.steps) {
      flags[stepStatusKey(step.id)] = stepStatusLabel(step, answers)
    }
  }
  return { ...answers, ...flags }
}

/** Component names used in the Figma tech doc's JSON examples. Other types keep their own key. */
const jsonComponentType: Record<string, string> = {
  text: 'input',
  name: 'title_and_name',
  radio: 'Radio',
  checkbox: 'CheckBox',
  declaration: 'declaration',
}

/** Hard-coded template blocks, named as in the tech doc (TemplateVehicleLookup). */
const templateComponentType: Record<string, string> = {
  template_vehicle_lookup: 'TemplateVehicleLookup',
  template_selected_finance: 'TemplateSelectedFinance',
  template_finance_steps: 'TemplateFinanceSteps',
  template_telesales_declaration: 'TemplateTelesalesDeclaration'
}

/** A template is a hard-coded block: it has no props in the JSON. */
export function isTemplate(question: Pick<QuestionDef, 'type'>): boolean {
  return question.type in templateComponentType
}

/** A field condition, in the shape of the tech doc's hideWhen / requiredWhen examples. */
function jsonCondition(c: Condition) {
  return { operator: c.operator, questionKey: c.questionKey, stepValue: c.value }
}

/** A step condition, in the shape of the tech doc's step lockedwhen example. */
function jsonStepCondition(c: Condition) {
  return { operator: c.operator, stepKey: c.questionKey, stepValue: c.value }
}

/** One component in the shape of the tech doc's examples: componentType, base, const, properties, features. */
export function componentJson(q: QuestionDef) {
  const isGroup = q.parts.length > 0
  // The tech doc's CheckBox and declaration examples store a Boolean; everything else here stores a String.
  const valueType = (item: QuestionDef) => (item.type === 'checkbox' || item.type === 'declaration' || isDisplayOnly(item) ? 'Boolean' : 'String')
  const optionList = (item: QuestionDef) => item.options.map(o => ({ label: o, value: o }))

  // Each answer the component stores. A group lists one per part, as the tech doc's multi-key example does.
  const constEntry = (item: QuestionDef) => ({
    questionKey: item.questionKey,
    value: valueType(item),
    validation: 'regex'
  })

  // Templates are hard-coded blocks, so they carry no props.
  const properties: Record<string, unknown> = isTemplate(q)
    ? {}
    : q.type === 'declaration'
      ? { declaration: q.declarationText, message: q.label }
      : q.type === 'checkbox'
        ? { message: q.label }
        : isAlertBlock(q)
          ? { title: q.label, message: q.message ?? '' }
        : isContent(q)
          ? { text: q.label }
          : { label: q.label, placeholder: q.placeholder, required: q.required, inSummary: q.inSummary }
  if (!isGroup && fieldTypeMap[q.type]?.hasOptions) properties.options = optionList(q)

  return {
    componentType: templateComponentType[q.type] ?? jsonComponentType[q.type] ?? q.type,
    base: { id: q.id },
    // A single component saves one entry. A group (parts) and a template are lists: a group has one entry per part, and a template lists the values it displays (none until the builder can add them).
    const: isDisplayOnly(q) ? q.parts.map(constEntry) : isGroup ? answerItems(q).map(constEntry) : constEntry(q),
    properties,
    features: {
      hideWhen: q.hideWhen.map(jsonCondition),
      requiredWhen: q.requiredWhen.map(jsonCondition)
    }
  }
}

/** One step (SalesStep) in the shape of the tech doc, with its components. */
export function stepJson(step: StepDef) {
  return {
    stepType: 'SalesStep',
    base: { id: step.id },
    const: { disabled: 'Boolean', reasonForDisabling: step.disableReasons },
    properties: {
      icon: step.icon,
      title: step.title,
      readOnly: step.disableEdit
    },
    features: {
      lockedwhen: step.lockedWhen.map(jsonStepCondition),
      userCanDisable: { enabled: step.userCanDisable, reasons: step.disableReasons }
    },
    optional: step.optional,
    questions: step.questions.map(componentJson)
  }
}

/** One phase in the shape of the tech doc: its icon and title, with its SalesStep objects. */
export function phaseJson(phase: PhaseDef) {
  return {
    id: phase.id,
    title: phase.title,
    icon: phase.icon,
    content: (phase.content ?? []).map(item => ({ position: item.position, ...componentJson(item.question) })),
    steps: phase.steps.map(stepJson)
  }
}

/** The schema in the shape of the tech doc: phases hold SalesStep objects, which hold their components. */
export function toJsonSchema(schema: FormSchema) {
  return {
    title: schema.title,
    phases: schema.phases.map(phaseJson)
  }
}
