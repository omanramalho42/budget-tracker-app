import { answersSchema, type Answers } from '@/lib/diagnosis'

const KEY = 'budget-tracker-diagnosis'
const KEEP_FOR = 30 * 86_400_000

/** Respostas guardadas só neste navegador, prontas ou pela metade. */
export type Draft = {
  answers: Partial<Answers>
  step: number
  /** Análise escrita por IA, para não pedir outra ao recarregar. */
  note: string | null
  savedAt: number
}

export function readDraft(): Draft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    // o que está guardado pode ser de uma versão antiga ou ter sido mexido
    const answers = answersSchema.partial().safeParse(draft?.answers)
    if (!answers.success || !Number.isInteger(draft.step)) return null
    if (!(Date.now() - draft.savedAt < KEEP_FOR)) {
      clearDraft()
      return null
    }
    return {
      answers: answers.data,
      step: draft.step,
      note: typeof draft.note === 'string' ? draft.note : null,
      savedAt: draft.savedAt,
    }
  } catch {
    return null
  }
}

/** Só as respostas completas podem ser importadas. */
export function readFinished(): Answers | null {
  const answers = answersSchema.safeParse(readDraft()?.answers)
  return answers.success ? answers.data : null
}

export function saveDraft(
  answers: Partial<Answers>,
  step: number,
  note: string | null = null,
) {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        answers,
        step,
        note,
        savedAt: Date.now(),
      } satisfies Draft),
    )
  } catch {
    // sem espaço ou em modo privado, o quiz funciona, mas não é lembrado
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(KEY)
  } catch {}
}
