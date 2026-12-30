import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CostEstimatePanel } from './CostEstimatePanel';

describe('cost estimate panel', () => {
  it('shows the monthly range, catalog, components, and assumptions', () => {
    render(
      <CostEstimatePanel
        value={{
          range: {
            currency: 'USD',
            monthly_low: 65,
            monthly_high: 180,
            assumptions: ['Estimated at 730 hours per month', 'Does not include data transfer'],
            catalog_version: 'aws-v1-fixture-2026-10-minimum-infrastructure',
            estimated_at: '2026-12-20T00:00:00Z',
          },
          components: [
            {
              category: 'Application runtime',
              monthly_low: 40,
              monthly_high: 100,
              reason: 'One service',
            },
          ],
          label: 'Estimated monthly AWS cost; not an actual AWS bill.',
        }}
      />,
    );

    expect(screen.getByRole('heading', { name: '$65–$180 a month' })).toBeInTheDocument();
    expect(screen.getByText(/aws-v1-fixture-2026-10-minimum-infrastructure/)).toBeInTheDocument();
    expect(screen.getByText(/Application runtime — \$40–\$100 a month/)).toBeInTheDocument();
    expect(screen.getByText('Does not include data transfer')).toBeInTheDocument();
    expect(screen.getByText(/not an actual AWS bill/i)).toBeInTheDocument();
  });

  it('does not turn missing estimate data into zero', () => {
    render(<CostEstimatePanel value={null} />);
    expect(screen.getByRole('heading', { name: 'Not available' })).toBeInTheDocument();
    expect(screen.getByText('No estimate assumptions were supplied.')).toBeInTheDocument();
  });
});
