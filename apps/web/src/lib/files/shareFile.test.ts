import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveFile } from './saveFile';
import { shareFile } from './shareFile';

vi.mock('./saveFile', () => ({ saveFile: vi.fn() }));

const CHAT = 'https://wa.me/525512345678';
const tab = { opener: {} as unknown, location: { replace: vi.fn() }, close: vi.fn() };
const load = vi.fn(async () => new Blob(['pdf']));
const run = (chatUrl: string | null = CHAT) => shareFile({ load, name: 'plan.pdf', chatUrl });

const device = ({ touch = false, share }: { touch?: boolean; share?: () => Promise<void> } = {}) => {
  vi.stubGlobal('matchMedia', () => ({ matches: touch }));
  vi.stubGlobal('navigator', share ? { share, canShare: () => true } : {});
};

const rejects = (name: string) => () => Promise.reject(new DOMException('no', name));

beforeEach(() => {
  vi.clearAllMocks();
  tab.opener = {};
  vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('shareFile', () => {
  it('opens the share menu with the PDF attached on a phone', async () => {
    const share = vi.fn(async (data?: ShareData) => void data);
    device({ touch: true, share });
    expect(await run()).toBe('shared');
    expect(share.mock.calls[0]?.[0]?.files?.[0]?.name).toBe('plan.pdf');
    expect(window.open).not.toHaveBeenCalled();
    expect(saveFile).not.toHaveBeenCalled();
  });

  it('downloads and opens the chat on a computer, even if it can share', async () => {
    device({ share: vi.fn() });
    expect(await run()).toBe('chatOpened');
    expect(saveFile).toHaveBeenCalledWith(expect.any(Blob), 'plan.pdf');
    expect(tab.location.replace).toHaveBeenCalledWith(CHAT);
    expect(tab.opener).toBeNull();
  });

  it('only downloads without a phone', async () => {
    device();
    expect(await run(null)).toBe('downloaded');
    expect(window.open).not.toHaveBeenCalled();
  });

  it('does not claim a chat that the browser blocked', async () => {
    device();
    vi.mocked(window.open).mockReturnValue(null);
    expect(await run()).toBe('downloaded');
  });

  it('closes the empty tab when the PDF fails', async () => {
    device();
    load.mockRejectedValueOnce(new Error('boom'));
    await expect(run()).rejects.toThrow('boom');
    expect(tab.close).toHaveBeenCalled();
  });

  it.each([
    ['AbortError', 'cancelled'],
    ['NotAllowedError', 'tapAgain'],
  ])('answers %s from the share menu', async (error, outcome) => {
    device({ touch: true, share: rejects(error) });
    expect(await run()).toBe(outcome);
    expect(saveFile).not.toHaveBeenCalled();
  });

  it('downloads when the share menu cannot take the file', async () => {
    device({ touch: true, share: rejects('DataError') });
    expect(await run()).toBe('downloaded');
    expect(saveFile).toHaveBeenCalled();
  });
});
