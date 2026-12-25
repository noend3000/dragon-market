/** Database functions raise P0001 with a sentence written for people. Anything else gets a plain fallback. */
export function errorMessage(error: unknown): string {
  const e = error as { code?: string; message?: string } | null;
  if (e?.code === 'P0001' && e.message) return e.message;
  if (error instanceof Error && !e?.code && error.name === 'UserError') return error.message;
  if (e?.message && /fetch|network/i.test(e.message)) return 'No connection to Dragon Market. Check your internet and try again.';
  if (e?.code === '23514' || e?.code === '22P02' || e?.code === '22003') return 'One of the values isn’t valid. Check the form and try again.';
  if (e?.code === '23505') return 'That’s already taken. Choose another one.';
  if (e?.code === '42501') return 'You don’t have permission to do that.';
  return 'That didn’t work. Try again in a moment.';
}
export class UserError extends Error {
  override name = 'UserError';
}
