// StopFailure hook (matcher: rate_limit): tur kullanım limitine takılıp kesildiyse işaret bırakır.
// Çıktısı Claude'a ulaşmaz; sonraki SessionStart işareti görüp checkpoint'le birlikte gösterir.
import { hookInput, markLimitHit } from "./lib.mjs";

try {
  const { error } = hookInput();
  if (!error || error === "rate_limit") markLimitHit(error);
} catch {
  /* sessiz kal */
}
