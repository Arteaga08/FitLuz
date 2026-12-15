import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CalendarPanel } from './CalendarPanel';
import { Checkbox } from './Checkbox';
import { DatePicker } from './DatePicker';
import { Dialog } from './Dialog';
import { LinkShare } from './LinkShare';
import { MultiSelect } from './MultiSelect';
import { Select } from './Select';
import { Tabs } from './Tabs';
import { ToastProvider, useToast } from './ToastProvider';

const sexes = [
  { value: 'female', label: 'Mujer' },
  { value: 'male', label: 'Hombre' },
  { value: 'other', label: 'Otro' },
];

const SelectDemo = () => {
  const [value, setValue] = useState('');
  return <Select label="Sexo" options={sexes} value={value} onChange={setValue} />;
};

const TagsDemo = () => {
  const [value, setValue] = useState<string[]>([]);
  return (
    <MultiSelect
      label="Etiquetas"
      options={[
        { value: 'a', label: 'En línea' },
        { value: 'b', label: 'Mensual' },
      ]}
      value={value}
      onChange={setValue}
    />
  );
};

const DateDemo = ({ initial = '' }: { initial?: string }) => {
  const [value, setValue] = useState(initial);
  return (
    <DatePicker label="Fecha de nacimiento" value={value} onChange={setValue} min="1900-01-01" max="2026-12-09" startWithYear />
  );
};

describe('own dropdown', () => {
  it('picks with the pointer and shows the choice', async () => {
    const user = userEvent.setup();
    render(<SelectDemo />);

    await user.click(screen.getByRole('button', { name: /sexo/i }));
    await user.click(screen.getByRole('option', { name: 'Hombre' }));

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sexo/i })).toHaveTextContent('Hombre');
  });

  it('works with the keyboard and gives focus back', async () => {
    const user = userEvent.setup();
    render(<SelectDemo />);

    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('listbox')).toHaveFocus();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');

    const trigger = screen.getByRole('button', { name: /sexo/i });
    expect(trigger).toHaveTextContent('Otro');
    expect(trigger).toHaveFocus();
  });

  it('closes with Escape without closing the dialog around it', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="Nuevo">
        <SelectDemo />
      </Dialog>,
    );

    await user.click(screen.getByRole('button', { name: /sexo/i }));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps the list open to pick several tags', async () => {
    const user = userEvent.setup();
    render(<TagsDemo />);

    await user.click(screen.getByRole('button', { name: /etiquetas/i }));
    await user.click(screen.getByRole('option', { name: 'En línea' }));
    await user.click(screen.getByRole('option', { name: 'Mensual' }));

    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /etiquetas/i })).toHaveTextContent('En línea, Mensual');
  });
});

describe('own calendar', () => {
  it('reaches a birth date by year, month and day', async () => {
    const user = userEvent.setup();
    render(<DateDemo />);

    await user.click(screen.getByRole('button', { name: /fecha de nacimiento/i }));
    await user.click(screen.getByRole('button', { name: '1994' }));
    await user.click(screen.getByRole('button', { name: 'Marzo' }));
    await user.click(screen.getByRole('button', { name: '14 de marzo de 1994' }));

    expect(screen.getByRole('button', { name: /fecha de nacimiento/i })).toHaveTextContent('14 de marzo de 1994');
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
  });

  it('moves between days with the arrows', async () => {
    const user = userEvent.setup();
    render(<DateDemo initial="1994-03-14" />);

    await user.click(screen.getByRole('button', { name: /fecha de nacimiento/i }));
    await user.keyboard('{ArrowRight}{ArrowDown}{Enter}');

    expect(screen.getByRole('button', { name: /fecha de nacimiento/i })).toHaveTextContent('22 de marzo de 1994');
  });

  it('does not offer days outside its limits', async () => {
    const user = userEvent.setup();
    render(<DateDemo initial="2026-12-09" />);

    await user.click(screen.getByRole('button', { name: /fecha de nacimiento/i }));

    expect(screen.getByRole('button', { name: '10 de diciembre de 2026' })).toBeDisabled();
  });
});

describe('calendar marks', () => {
  it('tells a screen reader which days have a record, and leaves the others as they were', () => {
    render(
      <CalendarPanel value="" initial="2026-12-08" min="2026-11-01" max="2026-12-31" startWithYear={false} onPick={() => {}} marked={(iso) => iso === '2026-12-05'} />,
    );

    expect(screen.getByRole('button', { name: '5 de diciembre de 2026, con entrenamiento' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '6 de diciembre de 2026' })).toBeInTheDocument();
  });
});

describe('tabs', () => {
  it('moves with the arrows and shows the panel of the tab', async () => {
    const user = userEvent.setup();
    const Demo = () => {
      const [value, setValue] = useState<'a' | 'b'>('a');
      return (
        <Tabs
          label="Secciones"
          tabs={[
            { id: 'a', label: 'Datos' },
            { id: 'b', label: 'Libreta' },
          ]}
          value={value}
          onChange={setValue}
        >
          contenido {value}
        </Tabs>
      );
    };
    render(<Demo />);

    await user.click(screen.getByRole('tab', { name: 'Datos' }));
    await user.keyboard('{ArrowRight}');

    expect(screen.getByRole('tab', { name: 'Libreta' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Libreta' })).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: 'Libreta' })).toHaveTextContent('contenido b');
  });
});

describe('checkbox', () => {
  it('starts unchecked', () => {
    render(<Checkbox>Acepto</Checkbox>);
    expect(screen.getByRole('checkbox', { name: 'Acepto' })).not.toBeChecked();
  });
});

describe('link share', () => {
  const share = <LinkShare url="https://x.mx/consentimiento/abc" phone="+525512345678" message="Hola" note="Vence pronto." />;

  it('copies the link and says so', async () => {
    const user = userEvent.setup();
    render(share);

    await user.click(screen.getByRole('button', { name: 'Copiar' }));

    expect(await navigator.clipboard.readText()).toBe('https://x.mx/consentimiento/abc');
    expect(screen.getByRole('status')).toHaveTextContent('Enlace copiado.');
  });

  it('offers to send it by WhatsApp without a referrer', () => {
    render(share);
    const link = screen.getByRole('link', { name: 'Enviar por WhatsApp' });
    expect(link).toHaveAttribute('href', 'https://wa.me/525512345678?text=Hola');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
});

describe('toast', () => {
  const Notify = () => {
    const notify = useToast();
    return (
      <button type="button" onClick={() => notify('Guardado.')}>
        guardar
      </button>
    );
  };

  it('shows inside the open dialog, which is the only reachable place', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <Dialog open onClose={() => {}} title="Expediente">
          <Notify />
        </Dialog>
      </ToastProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'guardar' }));

    expect(within(screen.getByRole('dialog')).getByRole('status')).toHaveTextContent('Guardado.');
    expect(screen.getAllByText('Guardado.')).toHaveLength(1);
  });
});

describe('calendar as a small modal', () => {
  it('opens over the form and Escape closes only the calendar', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <ToastProvider>
        <Dialog open onClose={onClose} title="Alta">
          <DateDemo initial="1994-03-14" />
        </Dialog>
      </ToastProvider>,
    );
    await user.click(screen.getByRole('button', { name: /fecha de nacimiento/i }));

    const calendar = screen.getByRole('dialog', { name: 'Fecha de nacimiento' });
    expect(calendar.tagName).toBe('DIALOG');
    expect(within(calendar).getByRole('button', { name: '14 de marzo de 1994' })).toHaveFocus();
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog', { name: 'Fecha de nacimiento' })).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});
