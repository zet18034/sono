import { z } from 'npm:zod@4'

/** Claude가 메모 한 건에서 돌려주는 제안 하나. 앱의 proposals.payload에 그대로 들어간다. */
export const SuggestionSchema = z.object({
  kind: z.enum(['event', 'task', 'project', 'thought']),
  title: z.string(),
  /** YYYY-MM-DD, 모르면 null */
  date: z.string().nullable(),
  /** HH:MM, 모르면 null */
  start_time: z.string().nullable(),
  end_time: z.string().nullable(),
  project_name: z.string().nullable(),
  new_project: z.boolean(),
  /** project 또는 큰 할 일을 나눈 단계(순서대로) */
  steps: z.array(z.string()),
  tags: z.array(z.string()),
  priority: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  needs_confirmation: z.boolean(),
  confirmation_note: z.string().nullable(),
  /** 날짜를 정할 때 근거로 삼은 메모 속 문구(그대로) */
  date_evidence: z.string().nullable(),
})

export const ClassifyResultSchema = z.object({
  items: z.array(SuggestionSchema).min(1).max(5),
})

export type Suggestion = z.infer<typeof SuggestionSchema>
export type ClassifyResult = z.infer<typeof ClassifyResultSchema>
