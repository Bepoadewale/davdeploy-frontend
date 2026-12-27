// A setting's name, as the API accepts it.
export const NAME = /^[A-Z_][A-Z0-9_]{0,63}$/;

/** "NAME=value" lines to a map; blank lines and lines starting with # are skipped. */
export function parseVariables(text: string): {
  variables: Record<string, string>;
  error?: string;
} {
  const variables: Record<string, string> = {};
  for (const [index, raw] of text.split('\n').entries()) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const at = line.indexOf('=');
    const name = at > 0 ? line.slice(0, at).trim() : '';
    if (!NAME.test(name)) {
      return {
        variables,
        error: `Line ${index + 1}: write NAME=value, with a name in capitals, digits and underscores.`,
      };
    }
    variables[name] = line.slice(at + 1);
  }
  return { variables };
}
