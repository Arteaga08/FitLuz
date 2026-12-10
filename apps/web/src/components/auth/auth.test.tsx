import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { failure, success } from '@/test/apiResponses';
import { router } from '@/test/navigation';
import { CodeForm } from './CodeForm';
import { LoginForm } from './LoginForm';
import { RestoreSession } from './RestoreSession';
import { SetupTwoFactor } from './SetupTwoFactor';

vi.mock('next/navigation', async () => {
  const { router } = await import('@/test/navigation');
  return { useRouter: () => router };
});
vi.mock('qrcode', () => ({ default: { toDataURL: async () => 'data:image/png;base64,qr' } }));

const fetchMock = vi.fn<typeof fetch>();
const calledPaths = () => fetchMock.mock.calls.map(([url]) => String(url));

beforeEach(() => vi.stubGlobal('fetch', fetchMock));
afterEach(() => {
  fetchMock.mockReset();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

const fillLogin = async (email: string, password: string) => {
  const user = userEvent.setup();
  render(<LoginForm />);
  if (email) await user.type(screen.getByLabelText('Correo'), email);
  if (password) await user.type(screen.getByLabelText('Contraseña'), password);
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
  return user;
};

describe('LoginForm', () => {
  const expectRejected = () => {
    expect(screen.getByRole('alert')).toHaveTextContent('Correo o contraseña inválidos.');
    for (const label of ['Correo', 'Contraseña']) {
      expect(screen.getByLabelText(label)).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByLabelText(label)).toHaveAccessibleDescription('Correo o contraseña inválidos.');
    }
  };

  it.each([
    ['empty fields', '', ''],
    ['an email that does not look like one', 'luz@consultorio', 'secreta'],
  ])('shows one message for %s, without calling the API', async (_name, email, password) => {
    await fillLogin(email, password);

    expectRejected();
    expect(screen.getByLabelText('Correo')).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows the same message when the API rejects them', async () => {
    fetchMock.mockResolvedValueOnce(failure(401, 'Correo o contraseña incorrectos.'));

    await fillLogin('luz@consultorio.mx', 'mala');

    await waitFor(expectRejected);
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled();
    expect(router.push).not.toHaveBeenCalled();
  });

  it.each([
    ['verify', '/entrar/codigo'],
    ['setup', '/entrar/configurar'],
  ])('goes on to the "%s" step', async (next, path) => {
    fetchMock.mockResolvedValueOnce(success({ next }));

    await fillLogin('luz@consultorio.mx', ' secreta ');

    await waitFor(() => expect(router.push).toHaveBeenCalledWith(path));
    // The password travels exactly as typed.
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe('{"email":"luz@consultorio.mx","password":" secreta "}');
  });

  it('keeps the message of too many attempts', async () => {
    const message = 'Demasiados intentos fallidos. Espera 15 minutos e intenta de nuevo.';
    fetchMock.mockResolvedValueOnce(failure(429, message));

    await fillLogin('luz@consultorio.mx', 'mala');

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByLabelText('Correo')).not.toHaveAttribute('aria-invalid');
  });

  it('never sends the password in the address if used before the page is ready', () => {
    const { container } = render(<LoginForm />);

    expect(container.querySelector('form')).toHaveAttribute('method', 'post');
  });
});

describe('CodeForm', () => {
  const submitCode = async (code: string) => {
    const user = userEvent.setup();
    render(<CodeForm endpoint="/auth/2fa/verify" submitText="Confirmar" submittingText="Confirmando" />);
    if (code) await user.type(screen.getByLabelText('Código'), code);
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
  };

  it.each([
    ['', 'Escribe el código de tu app.'],
    ['123', 'El código tiene 6 números.'],
  ])('does not send "%s"', async (code, message) => {
    await submitCode(code);

    expect(screen.getByLabelText('Código')).toHaveAccessibleDescription(message);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('opens the session and goes home', async () => {
    fetchMock.mockResolvedValueOnce(success());

    await submitCode('123456');

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/inicio'));
    expect(calledPaths()).toEqual(['/api/v1/auth/2fa/verify']);
  });

  it('shows a wrong code next to the field and offers to start over', async () => {
    fetchMock.mockResolvedValueOnce(failure(401, 'Ese código no es correcto.'));

    await submitCode('000000');

    await waitFor(() =>
      expect(screen.getByLabelText('Código')).toHaveAccessibleDescription('Ese código no es correcto.'),
    );
    expect(screen.getByRole('link', { name: 'Volver a entrar' })).toHaveAttribute('href', '/entrar');
  });
});

describe('SetupTwoFactor', () => {
  const setup = { secret: 'ABCDEFGHIJKLMNOP', otpauthUrl: 'otpauth://totp/x?secret=ABCDEFGHIJKLMNOP' };

  // A second call would replace the secret behind the QR on screen.
  it('asks for the secret only once and shows the QR and the key', async () => {
    fetchMock.mockImplementation(async () => success(setup));

    render(
      <StrictMode>
        <SetupTwoFactor />
      </StrictMode>,
    );

    expect(await screen.findByRole('img', { name: 'Código QR para tu app de autenticación' })).toBeInTheDocument();
    expect(screen.getByText('ABCD EFGH IJKL MNOP')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Activar' })).toBeInTheDocument();
    expect(calledPaths()).toEqual(['/api/v1/auth/2fa/setup']);
  });

  it('explains an expired attempt and offers to start over', async () => {
    fetchMock.mockResolvedValueOnce(failure(401, 'Tu verificación venció. Inicia sesión de nuevo.'));

    render(<SetupTwoFactor />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Tu verificación venció.');
    expect(screen.getByRole('link', { name: 'Volver a entrar' })).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});

describe('RestoreSession', () => {
  it('renews the session once and renders the page again', async () => {
    fetchMock.mockImplementation(async () => success());

    render(
      <StrictMode>
        <RestoreSession />
      </StrictMode>,
    );

    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(calledPaths()).toEqual(['/api/v1/auth/refresh']);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('goes to the login when there is no session left', async () => {
    fetchMock.mockResolvedValueOnce(failure(401, 'Tu sesión venció.'));

    render(<RestoreSession />);

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/entrar'));
  });

  it('does not sign her out over a server failure, and lets her try again', async () => {
    fetchMock.mockResolvedValueOnce(failure(500, 'boom')).mockResolvedValueOnce(success());

    render(<RestoreSession />);
    await userEvent.click(await screen.findByRole('button', { name: 'Intentar de nuevo' }));

    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(router.replace).not.toHaveBeenCalled();
  });
});
