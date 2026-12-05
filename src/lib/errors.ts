export function friendlyMessage(caught: unknown, fallback: string): string {
  if (caught instanceof Error && caught.message.trim()) return caught.message.trim();
  if (typeof caught === 'string' && caught.trim()) return caught.trim();
  return fallback;
}
