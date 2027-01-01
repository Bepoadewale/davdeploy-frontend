import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import PublicCustomerInfoPage from './PublicCustomerInfoPage';

const customerInfoRoutes: Array<[string, string, RegExp]> = [
  ['/security', 'Security and trust', /does not hold an independent security certification/i],
  ['/privacy', 'Privacy Policy', /we do not sell personal data/i],
  ['/terms', 'Terms of Service', /solely responsible for every charge AWS bills/i],
  ['/acceptable-use', 'Acceptable Use Policy', /mine cryptocurrency/i],
  ['/subprocessors', 'Subprocessors', /delivery of sign-in codes/i],
  ['/pricing', 'Pricing', /no card needed/i],
  ['/disconnect', 'Disconnect and close a workspace', /does not by itself delete/i],
  ['/faq', 'Frequently asked questions', /^AWS\. Other providers/i],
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

  it('offers links to every customer information page from the public footer', () => {
    render(
      <MemoryRouter initialEntries={['/faq']}>
        <PublicCustomerInfoPage />
      </MemoryRouter>,
    );

    const footer = screen.getByRole('contentinfo', { name: /public site navigation/i });
    for (const [label, path] of [
      ['Security', '/security'],
      ['Privacy', '/privacy'],
      ['Terms', '/terms'],
      ['Acceptable use', '/acceptable-use'],
      ['Subprocessors', '/subprocessors'],
      ['Pricing', '/pricing'],
      ['Disconnect', '/disconnect'],
      ['FAQ', '/faq'],
      ['Support', '/support'],
      ['Status', '/status'],
    ]) {
      expect(within(footer).getByRole('link', { name: label })).toHaveAttribute('href', path);
    }
  });
});
