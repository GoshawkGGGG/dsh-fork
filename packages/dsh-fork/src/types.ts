/** Payload of one `dshFork/fork` invocation. */
export interface ForkRequest {
  readonly sessionId: string
  readonly workspaceId: string
  readonly presetId?: string
  /** Inclusive event seq to cut at; validated against the source log. */
  readonly seq?: number
  /** Turn number whose completed turn/end is the cut; resolved Host-side. */
  readonly turn?: number
}

/** Plain outcome of a fork; `ok: false` carries a refusal code the client localizes. */
export type ForkOutcome =
  | { readonly ok: true; readonly sessionId: string }
  | { readonly ok: false; readonly code: string; readonly detail?: string }
