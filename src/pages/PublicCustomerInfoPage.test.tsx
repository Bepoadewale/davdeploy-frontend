import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import PublicCustomerInfoPage from './PublicCustomerInfoPage';

const customerInfoRoutes: Array<[string, string, RegExp]> = [
  ['/security', 'Security and trust', /does not claim SOC 2/i],
  ['/privacy', 'Privacy notice', /does not claim an automatic purge/i],
  ['/terms', 'Pilot terms and service boundaries', /AWS bills actual usage/i],
  ['/pricing', 'Pricing and guided pilot', /does not offer self-service checkout/i],
  ['/disconnect', 'Disconnect and close a pilot', /does not by itself prove/i],
  ['/faq', 'Frequently asked questions', /AWS is the currently supported cloud/i],
  ['/support', 'Support', /no general service-level commitment/i],
];

describe('public customer information', () => {
  it.each(customerInfoRoutes)(
    'shows current customer information at %s',
    async (path, heading, detail) => {
      render(
        <MemoryRouter initialEntries={[path]}>
          <PublicCustomerInfoPage />
        </MemoryRouter>,
      );

      expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
      expect(screen.getByText(detail)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'support@davdeploy.tech' })).toHaveAttribute(
        'href',
        'mailto:support@davdeploy.tech',
      );
    },
  );

  it('offers links to all trust and pilot pages from the public footer', () => {
    render(
      <MemoryRouter initialEntries={['/faq']}>
        <PublicCustomerInfoPage />
      </MemoryRouter>,
    );

    const footer = screen.getByRole('contentinfo', { name: /public site navigation/i });
    for (const [label, path] of [
      ['Security', '/security'],
      ['Privacy', '/privacy'],
      ['Pilot terms', '/terms'],
      ['Pricing', '/pricing'],
      ['Disconnect', '/disconnect'],
      ['FAQ', '/faq'],
      ['Support', '/support'],
    ]) {
      expect(within(footer).getByRole('link', { name: label })).toHaveAttribute('href', path);
    }
  });
});
