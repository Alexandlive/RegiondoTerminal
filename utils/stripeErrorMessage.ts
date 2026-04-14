/**
 * Human-readable message from Stripe Terminal / SDK errors.
 */

export function stripeErrorMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err) {
    const m = (err as { message?: unknown }).message;
    if (typeof m === 'string' && m.length) {
      return m;
    }
  }
  return 'Stripe Terminal error';
}
