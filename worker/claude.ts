import Anthropic from '@anthropic-ai/sdk'

/** Paid, and optional: it answers only when the secret ANTHROPIC_API_KEY is set. */
export const CLAUDE = 'claude-opus-5-5'
/** Answers a day for all rooms together, so a forgotten tab cannot run up a bill. The free models take over after that. */
const DAILY = 100

interface Prompt { fixed: string; live?: string; messages: { role: 'user' | 'assistant'; content: string }[]; effort: 'medium' | 'high' }

/** The text of one answer, piece by piece. It throws when Claude cannot answer, and the next model in line takes over. */
export async function* claude(env: Env, { fixed, live, messages, effort }: Prompt, signal: AbortSignal): AsyncGenerator<string> {
  // One object counts for every room. Its name is not a valid address, so nobody can open it.
  if (!(await env.ROOM.get(env.ROOM.idFromName('#claude')).paid(DAILY))) throw new Error('daily limit reached')
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, ...(env.ANTHROPIC_BASE_URL && { baseURL: env.ANTHROPIC_BASE_URL }) })
  const stream = client.beta.messages.stream({
    model: CLAUDE, max_tokens: 8_000, output_config: { effort }, speed: 'fast',
    // speed: the first word after 4 to 5 seconds instead of 7 to 12, at twice the price. ponytail: its own rate limit is not handled, the free models take over.
    // A harmless question that the safety check stops by mistake is answered by the model Anthropic names for it.
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    // The rules never change, so a second question soon after pays a twentieth of their price.
    system: [{ type: 'text', text: fixed, cache_control: { type: 'ephemeral' } }, ...(live ? [{ type: 'text' as const, text: live }] : [])],
    messages: messages.slice(messages.findIndex(m => m.role === 'user')),      // a talk starts with a question
  }, { signal })
  const t = Date.now(); let first = 0
  for await (const e of stream) {
    if (!first && e.type === 'content_block_delta' && e.delta.type === 'text_delta') first = Date.now() - t
    if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') yield e.delta.text
    if (e.type === 'message_delta') {
      const { input_tokens, cache_read_input_tokens, output_tokens } = e.usage
      console.log('claude:', effort, first, 'ms', JSON.stringify({ input_tokens, cache_read_input_tokens, output_tokens }))
      if (e.delta.stop_reason === 'refusal') throw new Error('refused')
    }
  }
}
