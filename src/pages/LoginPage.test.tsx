import axe from 'axe-core';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LoginPage from './LoginPage';

const totp = vi.hoisted(() => ({ beginTotpEnrollment: vi.fn() }));

vi.mock('qrcode', () => ({
  default: { toDataURL: vi.fn().mockResolvedValue('data:image/png;base64,qr-code') },
}));

vi.mock('../auth/cognitoEmail', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../auth/cognitoEmail')>()),
  beginTotpEnrollment: totp.beginTotpEnrollment,
}));

const auth = vi.hoisted(() => ({
  profile: null as { workspace: { id: string } } | null,
  loading: false,
  error: null as string | null,
  signInWithGoogle: vi.fn<() => Promise<void>>(),
  startEmailSignUp: vi.fn(),
  verifyEmailCode: vi.fn(),
  startPasswordSignIn: vi.fn(),
  verifyTotpSignIn: vi.fn(),
  completeTotpSetup: vi.fn(),
  startPasswordSetup: vi.fn(),
  confirmPasswordSetup: vi.fn(),
  localSignIn: vi.fn(),
}));

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => auth,
}));

const testConfig = vi.hoisted(() => ({
  authMode: 'oidc',
  localLoginEnabled: false,
  cognito: { region: 'us-east-1' },
  turnstileSiteKey: '',
}));

vi.mock('../config', () => ({
  config: testConfig,
  emailOtpConfigured: true,
  googleSignInConfigured: true,
}));

describe('hosted workspace sign-in', () => {
  beforeEach(() => {
    testConfig.turnstileSiteKey = '';
    delete window.turnstile;
    auth.profile = null;
    auth.loading = false;
    auth.error = null;
    auth.signInWithGoogle.mockReset().mockResolvedValue();
    auth.startEmailSignUp.mockReset();
    auth.verifyEmailCode.mockReset();
    auth.startPasswordSignIn.mockReset();
    auth.verifyTotpSignIn.mockReset();
    auth.completeTotpSetup.mockReset();
    auth.startPasswordSetup.mockReset();
    auth.confirmPasswordSetup.mockReset();
    auth.localSignIn.mockReset();
    totp.beginTotpEnrollment.mockReset();
  });

  it('presents configured email and Google workspace access', () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /sign in to your workspace/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /clear cloud decisions/i })).toBeInTheDocument();
    expect(screen.getByText(/sign in to continue with your workspace/i)).toBeInTheDocument();
    expect(screen.getByText('Verified membership')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Sign in with password' })).toBeEnabled();
    expect(screen.queryByText('Workspace access is not configured')).not.toBeInTheDocument();
  });

  it('presents explicit sign-in and account-creation paths', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const signIn = screen.getByRole('button', { name: 'Sign in' });
    const createAccount = screen.getByRole('button', { name: 'Create account' });
    expect(signIn).toHaveAttribute('aria-pressed', 'true');
    await user.click(createAccount);
    expect(createAccount).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { name: 'Create your workspace.' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Create account' })).toHaveLength(2);
  });

  it('opens on account creation from the free-trial link', () => {
    render(
      <MemoryRouter initialEntries={['/login?mode=create-account']}>
        <LoginPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Create your workspace.' })).toBeInTheDocument();
  });

  it('requires an authenticator code after password sign-in', async () => {
    auth.startPasswordSignIn.mockResolvedValue({
      status: 'TOTP_CHALLENGE',
      email: 'person@example.com',
      session: 'session-1',
    });
    auth.verifyEmailCode.mockResolvedValue({ status: 'AUTHENTICATED', identityToken: 'token' });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText('Work email'), 'person@example.com');
    await user.type(screen.getByLabelText('Password'), 'password');
    await user.click(screen.getByRole('button', { name: 'Sign in with password' }));
    expect(auth.startPasswordSignIn).toHaveBeenCalledWith('person@example.com', 'password');
    expect(await screen.findByLabelText('Authenticator code')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Enter the code from your authenticator app.',
    );

    await user.type(screen.getByLabelText('Authenticator code'), '123456');
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }));
    expect(auth.verifyTotpSignIn).toHaveBeenCalledWith(
      { status: 'TOTP_CHALLENGE', email: 'person@example.com', session: 'session-1' },
      '123456',
    );
  });

  it('shows progress from the authenticator code until the workspace answers', async () => {
    auth.startPasswordSignIn.mockResolvedValue({
      status: 'TOTP_CHALLENGE',
      email: 'person@example.com',
      session: 'session-1',
    });
    let answer: (value: null) => void = () => undefined;
    auth.verifyTotpSignIn.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );
    await user.type(screen.getByLabelText('Work email'), 'person@example.com');
    await user.type(screen.getByLabelText('Password'), 'password');
    await user.click(screen.getByRole('button', { name: 'Sign in with password' }));
    await user.type(await screen.findByLabelText('Authenticator code'), '123456');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }));

    const bar = screen.getByRole('progressbar', {
      name: 'Checking your code and opening your workspace',
    });
    await waitFor(() => expect(Number(bar.getAttribute('aria-valuenow'))).toBeGreaterThan(0));
    answer(null);
    await waitFor(() => expect(bar).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Verify and continue' })).toBeEnabled();
  });

  it('lets customers show and hide their password before submitting it', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const password = screen.getByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it("shows a scannable authenticator QR code and passes Cognito's enrollment session onward", async () => {
    auth.startPasswordSignIn.mockResolvedValue({
      status: 'TOTP_SETUP',
      email: 'person@example.com',
      session: 'password-session',
    });
    totp.beginTotpEnrollment.mockResolvedValue({
      secret: 'JBSWY3DPEHPK3PXP',
      session: 'enrollment-session',
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText('Work email'), 'person@example.com');
    await user.type(screen.getByLabelText('Password'), 'password');
    await user.click(screen.getByRole('button', { name: 'Sign in with password' }));

    expect(await screen.findByRole('img', { name: /scan this qr code/i })).toHaveAttribute(
      'src',
      'data:image/png;base64,qr-code',
    );
    expect(totp.beginTotpEnrollment).toHaveBeenCalledWith('us-east-1', 'password-session', true);
    await user.type(screen.getByLabelText('Authenticator code'), '123456');
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }));
    expect(auth.completeTotpSetup).toHaveBeenCalledWith(
      { status: 'TOTP_SETUP', email: 'person@example.com', session: 'enrollment-session' },
      '123456',
    );
  });

  it('starts account creation and lets a customer return to a different email', async () => {
    auth.startEmailSignUp.mockResolvedValue({
      status: 'CHALLENGE',
      challenge: { email: 'new@example.com', kind: 'SIGN_UP' },
      message: 'Enter the code sent to your email to create your workspace.',
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await user.type(screen.getByLabelText('Work email'), 'new@example.com');
    await user.type(screen.getByLabelText('Password'), 'password');
    await user.click(screen.getAllByRole('button', { name: 'Create account' })[1]);
    expect(auth.startEmailSignUp).toHaveBeenCalledWith('new@example.com', 'password', null);
    expect(await screen.findByText('Code sent to new@example.com')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Use a different email' }));
    expect(screen.getByLabelText('Work email')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('starts Google sign-in and makes provider errors visible', async () => {
    auth.error = 'Google sign-in could not be started.';
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Google sign-in could not be started.');
    await user.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(auth.signInWithGoogle).toHaveBeenCalledTimes(1);
  });

  it('redirects an established workspace instead of showing login controls', () => {
    auth.profile = { workspace: { id: 'workspace-1' } };
    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/overview" element={<p>Workspace overview</p>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Workspace overview')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign in with password' })).not.toBeInTheDocument();
  });

  it('has no automatically detectable WCAG 2.2 A/AA violations', async () => {
    const { container } = render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );
    const result = await axe.run(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
    });
    expect(result.violations).toEqual([]);
  });

  it('keeps typed and autofilled email values readable on the light sign-in field', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/public-v3.css'), 'utf8');
    expect(css).toContain('-webkit-text-fill-color: #172019;');
    expect(css).toContain('.email-auth-form input:-webkit-autofill');
    expect(css).toContain('box-shadow: 0 0 0 1000px #fffefa inset !important;');
  });

  it('uses explicit dark foreground colours for OTP instructions and controls', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/public-v3.css'), 'utf8');
    expect(css).toContain('.auth-code-recipient');
    expect(css).toContain('color: #4f584f;');
    expect(css).toContain('color: #29483b;');
  });

  it('requires the Turnstile check before creating an account and sends its token', async () => {
    testConfig.turnstileSiteKey = 'site-key';
    let solve: (token: string) => void = () => undefined;
    window.turnstile = {
      render: vi.fn((_element, options) => {
        expect(options.sitekey).toBe('site-key');
        solve = options.callback;
        return 'widget-1';
      }),
      remove: vi.fn(),
    };
    auth.startEmailSignUp.mockResolvedValue({
      status: 'CHALLENGE',
      challenge: { email: 'new@example.com', kind: 'SIGN_UP' },
      message: 'Enter the code sent to your email to create your workspace.',
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/login?mode=create-account']}>
        <LoginPage />
      </MemoryRouter>,
    );
    await user.type(screen.getByLabelText('Work email'), 'new@example.com');
    await user.type(screen.getByLabelText('Password'), 'password');
    const submit = screen.getAllByRole('button', { name: 'Create account' })[1];
    await waitFor(() => expect(window.turnstile?.render).toHaveBeenCalled());
    expect(submit).toBeDisabled();
    act(() => solve('turnstile-token'));
    expect(submit).toBeEnabled();
    await user.click(submit);
    expect(auth.startEmailSignUp).toHaveBeenCalledWith(
      'new@example.com',
      'password',
      'turnstile-token',
    );
  });

  it('shows no human check for sign-in', () => {
    testConfig.turnstileSiteKey = 'site-key';
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );
    expect(screen.queryByLabelText('Human check')).not.toBeInTheDocument();
  });
});
