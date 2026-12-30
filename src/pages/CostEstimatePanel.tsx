type Range = {
  currency?: string;
  monthly_low?: number;
  monthly_high?: number;
  assumptions?: unknown;
  catalog_version?: string;
  estimated_at?: string;
};

type Component = {
  category?: string;
  monthly_low?: number;
  monthly_high?: number;
  reason?: string;
};

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function money(value: number, currency: string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

function monthlyRange(low: unknown, high: unknown, currency: string): string {
  if (typeof low !== 'number' || typeof high !== 'number') return 'Not available';
  return `${money(low, currency)}–${money(high, currency)} a month`;
}

function estimatedAt(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

export function CostEstimatePanel({ value }: { value: unknown }) {
  const estimate = record(value);
  const range = (record(estimate?.range) ?? estimate) as Range | null;
  const currency = typeof range?.currency === 'string' ? range.currency : 'USD';
  const assumptions = Array.isArray(range?.assumptions)
    ? range.assumptions.filter((item): item is string => typeof item === 'string')
    : [];
  const components = Array.isArray(estimate?.components)
    ? estimate.components
        .map(record)
        .filter((item): item is Record<string, unknown> => item !== null)
    : [];
  const catalog = typeof range?.catalog_version === 'string' ? range.catalog_version : null;
  const quotedAt = estimatedAt(range?.estimated_at);
  const label = typeof estimate?.label === 'string' ? estimate.label : null;

  return (
    <section className="panel cost-estimate-panel" aria-labelledby="cost-estimate-title">
      <p className="eyebrow">Cost estimate</p>
      <h2 id="cost-estimate-title">
        {monthlyRange(range?.monthly_low, range?.monthly_high, currency)}
      </h2>
      <p className="muted">
        {label ??
          'Modeled monthly AWS cost. This is an estimate, not an AWS bill or a spending cap.'}
      </p>
      {catalog || quotedAt ? (
        <p className="cost-estimate-provenance">
          {catalog ? `Pricing catalog ${catalog}` : 'Pricing catalog not identified'}
          {quotedAt ? ` · estimated ${quotedAt}` : ''}
        </p>
      ) : null}
      {components.length ? (
        <div className="cost-estimate-components">
          <h3>Included cost components</h3>
          <ul>
            {components.map((item, index) => (
              <li key={`${String(item.category ?? 'component')}-${index}`}>
                <strong>
                  {typeof item.category === 'string' ? item.category : 'AWS component'} —{' '}
                  {monthlyRange(item.monthly_low, item.monthly_high, currency)}
                </strong>
                {typeof item.reason === 'string' ? <span>{item.reason}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="cost-estimate-assumptions">
        <h3>Assumptions and exclusions</h3>
        {assumptions.length ? (
          <ul>
            {assumptions.map((assumption, index) => (
              <li key={`${assumption}-${index}`}>{assumption}</li>
            ))}
          </ul>
        ) : (
          <p>No estimate assumptions were supplied.</p>
        )}
      </div>
    </section>
  );
}
