// StopFailure hook (matcher: rate_limit): leaves a mark if a turn was cut off by the usage limit.
// Its output does not reach Claude; the next SessionStart sees the mark and shows it with the checkpoint.
import { hookInput, markLimitHit } from "./lib.mjs";

try {
  const { error } = hookInput();
  if (!error || error === "rate_limit") markLimitHit(error);
} catch {
  /* stay silent */
}
