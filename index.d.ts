export interface Schedule { weekday?: number; hour?: number }
export function issueKey(date?: Date): string
export function sendTime(now?: Date, schedule?: Schedule): Date
export function isDue(now?: Date, schedule?: Schedule): boolean
export function weekWindow(end?: Date): { since: Date; until: Date }

export interface Weights { views?: number; clicks?: number; applications?: number; follows?: number; posts?: number; votes?: number; comments?: number; installs?: number; isNew?: number }
export const DEFAULT_WEIGHTS: Required<Weights>
export interface Signals { id: string | number; title?: string; views?: number; clicks?: number; applications?: number; follows?: number; posts?: number; votes?: number; comments?: number; installs?: number; isNew?: boolean; [k: string]: unknown }
export function scoreListing(l: Signals, weights?: Weights): number
export function rankListings<T extends Signals>(listings: T[], opts?: { limit?: number; weights?: Weights; exclude?: (l: T) => boolean }): Array<T & { score: number; rank: number }>

export interface TopItem { rank?: number; title: string; url: string; tagline?: string; category?: string; logo?: string; isNew?: boolean }
export interface OwnedItem { title: string; url?: string; statusLabel?: string; statusTone?: 'live' | 'hidden' | 'review' | 'off'; views?: number; clicks?: number; applications?: number; follows?: number; posts?: number; installs?: number; votes?: number; comments?: number; reviews?: number; note?: string; cta?: { label: string; url: string } }
export interface DigestInput {
  site: { name: string; url: string; accent?: string }
  issue?: { key?: string; dateLabel?: string }
  top?: TopItem[]
  owned?: OwnedItem[]
  upgrade?: { label: string; url: string; note?: string }
  promo?: { text?: string; html?: string }
  links: { unsubscribe: string; preferences?: string; browse?: string }
  intro?: string
  reason?: string
  postal?: string
  subject?: string
}
export function digestSubject(input: Pick<DigestInput, 'site' | 'top' | 'subject'>): string
export function renderDigest(input: DigestInput): { subject: string; text: string; html: string }

export function makeToken(bytes?: number): string
export function unsubscribeHeaders(opts: { url: string; mailto?: string }): { 'List-Unsubscribe': string; 'List-Unsubscribe-Post': string }
export function safeEqual(a: unknown, b: unknown): boolean
export const SUPPRESSING_EVENTS: readonly string[]
export function isSuppressingEvent(event: unknown): boolean

export function sendBatches(messages: Array<Record<string, unknown>>, opts: {
  send: (message: Record<string, unknown>) => Promise<unknown> | unknown
  pauseMs?: number
  batchSize?: number
  concurrency?: number
}): Promise<Array<{ to: string; id: string | null; error?: string }>>
export function sendResendBatches(messages: Array<Record<string, unknown>>, opts: { apiKey: string; pauseMs?: number; batchSize?: number; fetchImpl?: typeof fetch }): Promise<Array<{ to: string; id: string | null; error?: string }>>
export function resendLastEvent(id: string, opts: { apiKey: string; fetchImpl?: typeof fetch }): Promise<string | null>
