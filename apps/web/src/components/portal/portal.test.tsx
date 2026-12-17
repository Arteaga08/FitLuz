import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { portalApi } from '@/lib/api/portal';
import { useResource } from '@/lib/api/useResource';
import { failure, success } from '@/test/apiResponses';
import { router } from '@/test/navigation';
import { CreatePinForm } from './CreatePinForm';
import { InvitationAccess } from './InvitationAccess';
import { PatientGuard } from './PatientGuard';
import { PinLoginForm } from './PinLoginForm';

vi.mock('next/navigation', async () => {
  const { router } = await import('@/test/navigation');
  return { useRouter: () => router };
});

const fetchMock = vi.fn<typeof fetch>();
const calledPaths = () => fetchMock.mock.calls.map(([url]) => String(url));

beforeEach(() => vi.stubGlobal('fetch', fetchMock));
afterEach(() => {
  fetchMock.mockReset();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

const pinGroup = (name = 'PIN') => screen.getByRole('group', { name });
const boxes = (name = 'PIN') => within(pinGroup(name)).getAllByLabelText(/^Número/) as HTMLInputElement[];
const typed = (name = 'PIN') => boxes(name).map((box) => box.value).join('');
// Typing starts on the first box and moves on by itself.
const typePin = (user: ReturnType<typeof userEvent.setup>, digits: string, name = 'PIN') =>
  user.type(boxes(name)[0]!, digits);

describe('PinField', () => {
  const renderField = () => {
    render(<PinLoginForm />);
    return userEvent.setup();
  };

  it('has six hidden boxes that ask the phone for the number pad', () => {
    renderField();

    expect(boxes()).toHaveLength(6);
    for (const box of boxes()) {
      expect(box).toHaveAttribute('type', 'password');
      expect(box).toHaveAttribute('inputmode', 'numeric');
      expect(box).toHaveAttribute('pattern', '[0-9]*');
    }
  });

  it('takes only 6 digits, one per box', async () => {
    const user = renderField();

    await typePin(user, 'a48-29 15999');

    expect(typed()).toBe('482915');
    expect(boxes()[5]).toHaveFocus();
  });

  it('goes back and erases with Backspace', async () => {
    const user = renderField();
    await typePin(user, '482');

    await user.keyboard('{Backspace}');

    expect(typed()).toBe('48');
    expect(boxes()[2]).toHaveFocus();
  });

  it('replaces the digit of a box', async () => {
    const user = renderField();
    await typePin(user, '482915');

    await user.click(boxes()[1]!);
    await user.keyboard('7');

    expect(typed()).toBe('472915');
    expect(boxes()[2]).toHaveFocus();
  });

  // Typing the digit that is already there must still move on.
  it('can be typed again over a filled PIN', async () => {
    const user = renderField();
    await typePin(user, '482916');

    await user.click(boxes()[0]!);
    await user.keyboard('482915');

    expect(typed()).toBe('482915');
  });

  it('spreads a pasted PIN over the boxes', async () => {
    const user = renderField();

    await user.click(boxes()[0]!);
    await user.paste('482 915');

    expect(typed()).toBe('482915');
  });
});

describe('PinLoginForm', () => {
  const submitPin = async (pin: string) => {
    const user = userEvent.setup();
    render(<PinLoginForm />);
    if (pin) await typePin(user, pin);
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
  };

  it('never sends the PIN in the address', () => {
    const { container } = render(<PinLoginForm />);

    expect(container.querySelector('form')).toHaveAttribute('method', 'post');
  });

  it.each([
    ['', 'Escribe tu PIN.'],
    ['123', 'El PIN tiene 6 números.'],
  ])('does not send "%s"', async (pin, message) => {
    await submitPin(pin);

    expect(pinGroup()).toHaveAccessibleDescription(message);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('opens the notebook', async () => {
    fetchMock.mockResolvedValueOnce(success());

    await submitPin('482915');

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/mi-libreta'));
    expect(calledPaths()).toEqual(['/api/v1/portal/login']);
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe('{"pin":"482915"}');
  });

  it.each([
    [401, 'Ese PIN no es correcto.', 'Ese PIN no es correcto.'],
    [423, 'x', 'Bloqueamos tu acceso. Pídele a tu nutrióloga un enlace nuevo.'],
  ])('explains a %i next to the field', async (status, fromApi, shown) => {
    fetchMock.mockResolvedValueOnce(failure(status, fromApi));

    await submitPin('482915');

    expect(await screen.findByRole('alert')).toHaveTextContent(shown);
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled();
    expect(calledPaths()).toEqual(['/api/v1/portal/login']);
  });
});

describe('PinLoginForm refusals', () => {
  const submit = async () => {
    const user = userEvent.setup();
    render(<PinLoginForm />);
    await typePin(user, '482915');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
  };

  it.each([
    ['portal_device_unknown', 'No reconocemos este navegador. Entra con el enlace que te mandó tu nutrióloga.'],
    ['portal_access_ended', 'Pídele a tu nutrióloga un enlace nuevo.'],
  ])('explains %s next to the field', async (code, shown) => {
    fetchMock.mockResolvedValueOnce(failure(403, 'x', code));

    await submit();

    expect(await screen.findByRole('alert')).toHaveTextContent(shown);
  });

  // The origin check also answers 403: a new link would not fix it.
  it('does not ask for a new link over any other 403', async () => {
    fetchMock.mockResolvedValueOnce(failure(403, 'x'));

    await submit();

    expect(await screen.findByRole('alert')).toHaveTextContent('Algo salió mal');
    expect(screen.queryByText(/enlace/)).not.toBeInTheDocument();
    expect(boxes()[0]).not.toHaveAttribute('aria-invalid');
  });
});

describe('InvitationAccess', () => {
  const token = 'a'.repeat(64);
  const link = `/api/v1/portal/invitations/${token}`;

  it('asks to create the PIN the first time', async () => {
    fetchMock.mockResolvedValueOnce(success({ step: 'create' }));

    render(<InvitationAccess token={token} />);

    expect(await screen.findByRole('heading', { name: 'Crea tu PIN' })).toBeInTheDocument();
    expect(calledPaths()).toEqual([link]);
  });

  it('asks for the PIN afterwards and enters with the link', async () => {
    fetchMock.mockResolvedValueOnce(success({ step: 'pin' })).mockResolvedValueOnce(success());
    const user = userEvent.setup();
    render(<InvitationAccess token={token} />);

    expect(await screen.findByRole('heading', { name: 'Entra a tu libreta' })).toBeInTheDocument();
    await typePin(user, '482915');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/mi-libreta'));
    expect(calledPaths()).toEqual([link, `${link}/login`]);
  });

  it('says the link no longer works if it dies while the PIN is typed', async () => {
    fetchMock.mockResolvedValueOnce(success({ step: 'pin' })).mockResolvedValueOnce(failure(404, 'x'));
    const user = userEvent.setup();
    render(<InvitationAccess token={token} />);

    await screen.findByRole('heading', { name: 'Entra a tu libreta' });
    await typePin(user, '482915');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('heading', { name: 'Este enlace ya no sirve' })).toBeInTheDocument();
  });

  it.each([
    [404, 'Este enlace ya no sirve'],
    [423, 'Acceso bloqueado'],
  ])('explains a %i instead of showing a form', async (status, title) => {
    fetchMock.mockResolvedValueOnce(failure(status, 'x'));

    render(<InvitationAccess token={token} />);

    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /PIN|Entrar/ })).not.toBeInTheDocument();
  });

  it('lets the patient try again after a server failure', async () => {
    fetchMock.mockResolvedValueOnce(failure(500, 'boom')).mockResolvedValueOnce(success({ step: 'create' }));
    render(<InvitationAccess token={token} />);

    await userEvent.click(await screen.findByRole('button', { name: 'Intentar de nuevo' }));

    expect(await screen.findByRole('heading', { name: 'Crea tu PIN' })).toBeInTheDocument();
  });
});

describe('PinLoginForm failures that are not about the PIN', () => {
  it.each([
    [429, 'Demasiados intentos fallidos. Espera 15 minutos.', 'Demasiados intentos fallidos.'],
    [500, 'boom', 'Algo salió mal de nuestro lado.'],
  ])('shows a %i without marking the field', async (status, fromApi, shown) => {
    fetchMock.mockResolvedValueOnce(failure(status, fromApi));
    const user = userEvent.setup();
    render(<PinLoginForm />);

    await typePin(user, '482915');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(shown);
    expect(boxes()[0]).not.toHaveAttribute('aria-invalid');
  });
});

describe('CreatePinForm', () => {
  const token = 'a'.repeat(64);

  const submitPins = async (pin: string, confirmation: string) => {
    const user = userEvent.setup();
    render(<CreatePinForm token={token} />);
    if (pin) await typePin(user, pin);
    if (confirmation) await typePin(user, confirmation, 'Repite tu PIN');
    await user.click(screen.getByRole('button', { name: 'Crear PIN' }));
  };

  it('does not send two different PINs', async () => {
    await submitPins('482915', '482916');

    expect(pinGroup('Repite tu PIN')).toHaveAccessibleDescription('Los PIN no coinciden.');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not send a short PIN', async () => {
    await submitPins('48', '48');

    expect(pinGroup()).toHaveAccessibleDescription('El PIN tiene 6 números.');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('creates the PIN with the link and opens the notebook', async () => {
    fetchMock.mockResolvedValueOnce(success());

    await submitPins('482915', '482915');

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/mi-libreta'));
    expect(calledPaths()).toEqual([`/api/v1/portal/invitations/${token}/accept`]);
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe('{"pin":"482915"}');
  });

  it('asks for a harder PIN without spending the link', async () => {
    fetchMock.mockResolvedValueOnce(failure(400, 'x'));

    await submitPins('123456', '123456');

    await waitFor(() =>
      expect(pinGroup()).toHaveAccessibleDescription('Evita secuencias y números repetidos.'),
    );
    expect(screen.getByRole('button', { name: 'Crear PIN' })).toBeEnabled();
  });

  it('explains a link that no longer works and offers the way in', async () => {
    fetchMock.mockResolvedValueOnce(failure(404, 'x'));

    await submitPins('482915', '482915');

    expect(await screen.findByRole('heading', { name: 'Este enlace ya no sirve' })).toBeInTheDocument();
    expect(screen.getByText('Pídele a tu nutrióloga un enlace nuevo.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ya tengo mi PIN' })).toHaveAttribute('href', '/mi-libreta/entrar');
  });
});

describe('PatientGuard', () => {
  const me = { firstName: 'Ana', accessExpiresAt: '2027-01-01T00:00:00.000Z' };
  const renderGuard = () =>
    render(
      <StrictMode>
        <PatientGuard dock={<nav>dock</nav>}>
          <p>rutina</p>
        </PatientGuard>
      </StrictMode>,
    );

  it('starts the page while the access is checked, so it can ask for its data', async () => {
    fetchMock.mockImplementation(() => new Promise<Response>(() => {}));

    renderGuard();

    expect(screen.getByText('rutina')).toBeInTheDocument();
    expect(calledPaths().every((path) => path.endsWith('/portal/me'))).toBe(true);
  });

  it('renews the session once when the page and the check find it expired together', async () => {
    let renewed = false;
    fetchMock.mockImplementation(async (url) => {
      if (String(url).endsWith('/portal/refresh')) {
        renewed = true;
        return success();
      }
      return renewed ? success(me) : failure(401, 'x');
    });
    const Page = () => {
      const week = useResource('week', portalApi.week);
      return <p>{week.data === undefined ? 'cargando' : 'rutina'}</p>;
    };

    render(
      <PatientGuard dock={null}>
        <Page />
      </PatientGuard>,
    );

    expect(await screen.findByText('rutina')).toBeInTheDocument();
    expect(calledPaths().filter((path) => path.endsWith('/portal/refresh'))).toHaveLength(1);
  });

  it('renews an expired session once', async () => {
    let renewed = false;
    fetchMock.mockImplementation(async (url) => {
      if (String(url).endsWith('/portal/refresh')) {
        renewed = true;
        return success();
      }
      return renewed ? success(me) : failure(401, 'x');
    });

    renderGuard();

    expect(await screen.findByText('rutina')).toBeInTheDocument();
    expect(calledPaths().filter((path) => path.endsWith('/portal/refresh'))).toHaveLength(1);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('asks for the PIN when the session is over', async () => {
    fetchMock.mockImplementation(async () => failure(401, 'x'));

    renderGuard();

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/mi-libreta/entrar'));
  });

  it('says that only a new link helps when the access ended', async () => {
    fetchMock.mockImplementation(async () => failure(403, 'x'));

    renderGuard();

    expect(await screen.findByRole('heading', { name: 'Tu acceso venció' })).toBeInTheDocument();
    expect(screen.queryByText('dock')).not.toBeInTheDocument();
    expect(screen.queryByText('rutina')).not.toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('does not send the patient away over a server failure', async () => {
    let broken = true;
    fetchMock.mockImplementation(async () => (broken ? failure(500, 'boom') : success(me)));

    renderGuard();
    const retry = await screen.findByRole('button', { name: 'Intentar de nuevo' });
    broken = false;
    await userEvent.click(retry);

    expect(await screen.findByText('rutina')).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
