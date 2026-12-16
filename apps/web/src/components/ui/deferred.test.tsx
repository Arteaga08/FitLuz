import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '@/lib/messages/es-MX';
import { deferred, preloadWhenIdle } from './deferred';

type Props = { name: string };

const Piece = ({ name }: Props) => <input aria-label={name} />;
const Waiting = () => <p>Cargando pieza</p>;

const gate = () => {
  let resolve!: () => void;
  let reject!: () => void;
  const promise = new Promise<typeof Piece>((done, fail) => {
    resolve = () => done(Piece);
    reject = () => fail(new Error('offline'));
  });
  return { promise, resolve, reject };
};

afterEach(() => vi.useRealTimers());

describe('deferred', () => {
  it('shows the fallback, then the piece', async () => {
    const first = gate();
    const { Component } = deferred(() => first.promise, Waiting);
    render(<Component name="Nombre" />);
    expect(screen.getByText('Cargando pieza')).toBeInTheDocument();
    await act(async () => first.resolve());
    expect(screen.queryByText('Cargando pieza')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Nombre')).toBeInTheDocument();
  });

  it('paints a downloaded piece in the first render', async () => {
    const load = vi.fn(async () => Piece);
    const { Component, preload } = deferred(load, Waiting);
    await preload();
    render(<Component name="Nombre" />);
    expect(screen.getByLabelText('Nombre')).toBeInTheDocument();
    expect(screen.queryByText('Cargando pieza')).not.toBeInTheDocument();
    await preload();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('says so when the download fails and asks again on retry', async () => {
    const first = gate();
    const load = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue(Piece);
    const { Component } = deferred<Props>(load, Waiting);
    render(<Component name="Nombre" />);
    await act(async () => first.reject());
    expect(screen.getByRole('alert')).toHaveTextContent(messages.common.openError);
    await userEvent.click(screen.getByRole('button', { name: messages.common.retry }));
    expect(await screen.findByLabelText('Nombre')).toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(2);
  });
});

describe('preloadWhenIdle', () => {
  it('waits for the page to settle before downloading', () => {
    vi.useFakeTimers();
    const preload = vi.fn(async () => {});
    preloadWhenIdle(preload);
    expect(preload).not.toHaveBeenCalled();
    vi.advanceTimersByTime(3000);
    expect(preload).toHaveBeenCalledTimes(1);
  });

  it('can be cancelled', () => {
    vi.useFakeTimers();
    const preload = vi.fn(async () => {});
    preloadWhenIdle(preload)();
    vi.advanceTimersByTime(3000);
    expect(preload).not.toHaveBeenCalled();
  });
});
