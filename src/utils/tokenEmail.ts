/** The email address in a signed-in identity token, used only to pre-fill a form. */
export function tokenEmail(token: string | null | undefined): string {
  if (!token) return '';
  try {
    const part = (token.split('.')[1] ?? '').replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(
      atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '=')),
    ) as {
      email?: unknown;
    };
    return typeof payload.email === 'string' && payload.email.includes('@') ? payload.email : '';
  } catch {
    return '';
  }
}

/** Addresses typed into one field, separated by commas, semicolons or spaces. */
export function parseEmails(value: string): string[] {
  return value
    .split(/[\s,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}
