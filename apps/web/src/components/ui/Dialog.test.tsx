import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Dialog } from './Dialog';

const Harness = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Agregar">
        <p>Contenido</p>
      </Dialog>
    </>
  );
};

const openDialog = async () => {
  const user = userEvent.setup();
  render(<Harness />);
  await user.click(screen.getByRole('button', { name: 'Abrir' }));
  return user;
};

describe('Dialog', () => {
  it('is a modal named by its title', async () => {
    await openDialog();

    expect(screen.getByRole('dialog', { name: 'Agregar' })).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Contenido')).toBeInTheDocument();
  });

  it.each([
    ['the close button', async (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Cerrar' }))],
    ['Escape', async (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}')],
    ['a click on the backdrop', async (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('dialog'))],
  ])('closes with %s', async (_name, closeIt) => {
    const user = await openDialog();

    await closeIt(user);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('Contenido')).not.toBeInTheDocument();
  });

  it('stays open when the content is clicked', async () => {
    const user = await openDialog();

    await user.click(screen.getByText('Contenido'));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
