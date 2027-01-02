import axe from 'axe-core';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import HomePage from './HomePage';

describe('public product overview', () => {
  it('states the product outcome and labels the illustrative decision truthfully', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole('heading', { name: /deploy to your own AWS account/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Write what you need. We build the path.')).not.toBeInTheDocument();
    expect(
      screen.getByRole('figure', { name: /illustrative davdeploy decision brief/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('Example')).toBeInTheDocument();
    expect(screen.getByText('How it works')).toBeInTheDocument();
    expect(screen.getByText(/for small software teams/i)).toBeInTheDocument();
    expect(
      screen.getByText(/see the cost and every change before you approve/i),
    ).toBeInTheDocument();

    expect(screen.getByText('Your AWS account')).toBeInTheDocument();
    expect(screen.getByText('You approve every change')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /deploy to your own AWS account/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /start your free trial/i })).toHaveAttribute(
      'href',
      '/login?mode=create-account',
    );
    expect(screen.getByText(/your repository and AWS account/i)).toBeInTheDocument();
    expect(screen.getAllByText(/AWS/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/customers trust/i)).not.toBeInTheDocument();
    for (const link of screen.getAllByRole('link', { name: /^sign in/i })) {
      expect(link).toHaveAttribute('href', '/overview');
    }
    expect(screen.queryByRole('link', { name: /see the product/i })).not.toBeInTheDocument();
    expect(screen.getByText('Know the cost first')).toBeInTheDocument();
    expect(screen.getByText('AI plans. You approve.')).toBeInTheDocument();
    expect(screen.getByText(/run in your AWS account, and stay there/)).toBeInTheDocument();
    expect(screen.getByText(/AI can never approve a plan/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /pause architecture illustration/i }),
    ).toBeInTheDocument();
    expect(document.querySelector('video source')).toHaveAttribute(
      'src',
      '/media/davdeploy/hero-idea-to-architecture.mp4',
    );
  });

  it('has no automatically detectable WCAG 2.2 A/AA violations', async () => {
    const { container } = render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );
    const result = await axe.run(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
    });
    expect(result.violations).toEqual([]);
  }, 15_000);
});
