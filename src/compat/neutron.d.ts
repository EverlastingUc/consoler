import type { ConsolerSignal, ConsolerSignalKind } from "../index.js";

export type NeutronSignalType = "state-mismatch" | "integrity-mismatch" | "unexpected-transition";
export declare function createNeutronSignalAdapter(options: {
  kindByType: Partial<Record<NeutronSignalType, ConsolerSignalKind>>;
  now?: () => number;
}): (input: unknown) => { ok: true; value: Readonly<ConsolerSignal> } | { ok: false; reason?: string };
