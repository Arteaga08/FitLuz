import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BarbellIcon } from '@/components/icons/glyphs/BarbellIcon';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { CodeField } from './CodeField';
import { EmptyState } from './EmptyState';
import { InlineError } from './InlineError';
import { Skeleton } from './Skeleton';
import { TextField } from './TextField';
import { Toast, TOAST_MS } from './Toast';

describe('Button', () => {
  it('is not a submit button unless asked', () => {
    render(<Button>Guardar</Button>);

    expect(screen.getByRole('button', { name: 'Guardar' })).toHaveAttribute('type', 'button');
  });

  it('while loading says what it is doing and cannot be pressed again', async () => {
    const onClick = vi.fn();
    render(
      <Button loading loadingText="Guardando" onClick={onClick}>
        Guardar
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Guardando' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('TextField', () => {
  it('has a visible label', () => {
    render(<TextField label="Correo" />);

    expect(screen.getByLabelText('Correo')).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('ties its error to the input', () => {
    render(<TextField label="Correo" error="Ese correo no parece válido." />);

    const input = screen.getByLabelText('Correo');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Ese correo no parece válido.');
  });
});

describe('CodeField', () => {
  const Harness = () => {
    const [code, setCode] = useState('');
    return <CodeField label="Código" value={code} onValueChange={setCode} />;
  };

  it('asks for the numeric keyboard and keeps six digits', async () => {
    render(<Harness />);
    const input = screen.getByLabelText('Código');
    expect(input).toHaveAttribute('inputmode', 'numeric');

    await userEvent.type(input, '1a2-3 4567');

    expect(input).toHaveValue('123456');
  });

  it('accepts a pasted code with a space', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByLabelText('Código');

    await user.click(input);
    await user.paste('123 456');

    expect(input).toHaveValue('123456');
  });
});

describe('Toast', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps a polite live region while empty', () => {
    render(<Toast message={null} onDismiss={() => {}} />);

    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('goes away on its own', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(<Toast message="Cambios guardados" onDismiss={onDismiss} />);

    expect(screen.getByRole('status')).toHaveTextContent('Cambios guardados');
    act(() => vi.advanceTimersByTime(TOAST_MS));

    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('can be dismissed', async () => {
    const onDismiss = vi.fn();
    render(<Toast message="Cambios guardados" onDismiss={onDismiss} />);

    await userEvent.click(screen.getByRole('button', { name: 'Quitar aviso' }));

    expect(onDismiss).toHaveBeenCalledOnce();
  });
});

describe('static pieces', () => {
  it('announces an inline error', () => {
    render(<InlineError>No pudimos guardar los cambios.</InlineError>);

    expect(screen.getByRole('alert')).toHaveTextContent('No pudimos guardar los cambios.');
  });

  it('hides the skeleton from screen readers', () => {
    const { container } = render(<Skeleton className="h-10" />);

    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('says what is empty', () => {
    render(<EmptyState icon={BarbellIcon} text="Todavía no hay rutinas." />);

    expect(screen.getByText('Todavía no hay rutinas.')).toBeInTheDocument();
  });
});
