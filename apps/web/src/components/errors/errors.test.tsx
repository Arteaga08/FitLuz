import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import RootError from '@/app/error';
import OwnerError from '@/app/(owner)/error';
import { RootNotFound } from './RootNotFound';

const navigation = vi.hoisted(() => ({ pathname: '/nada' }));
vi.mock('next/navigation', () => ({ usePathname: () => navigation.pathname }));

describe('error pages', () => {
  it.each([
    ['root', RootError, 1],
    ['owner', OwnerError, 2],
  ])('the %s one offers to try again', async (_name, Page, level) => {
    const retry = vi.fn();
    render(<Page retry={retry} />);

    expect(screen.getByRole('heading', { level, name: 'Algo salió mal' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Intentar de nuevo' }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it.each([
    ['/nada', '/inicio'],
    ['/mi-libreta/nada', '/mi-libreta'],
  ])('sends a missing %s back to %s', (pathname, href) => {
    navigation.pathname = pathname;
    render(<RootNotFound />);

    expect(screen.getByRole('link', { name: 'Ir al inicio' })).toHaveAttribute('href', href);
  });
});
