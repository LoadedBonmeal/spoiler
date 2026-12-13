interface Env {
  ROOM: DurableObjectNamespace<import('./room.ts').Room>
  AI: Ai
  ADMIN_PIN: string
  /** Paid and optional. Without it the assistant runs on the free open models alone. */
  ANTHROPIC_API_KEY?: string
  /** Only for tests, which answer in Anthropic's place. */
  ANTHROPIC_BASE_URL?: string
  /** Both unset on a laptop, where the bot check is off. */
  TURNSTILE_SECRET?: string
  TURNSTILE_SITEKEY?: string
  TURNSTILE_HOSTNAMES?: string
}
