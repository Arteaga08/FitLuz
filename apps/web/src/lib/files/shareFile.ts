import { saveFile } from './saveFile';

type ShareRequest = {
  load: () => Promise<Blob>;
  name: string;
  /** The patient's chat, or null without a phone. */
  chatUrl: string | null;
};

/** `tapAgain`: the file took too long and the browser wants a new tap to open its menu. */
type ShareOutcome = 'shared' | 'cancelled' | 'tapAgain' | 'downloaded' | 'chatOpened';

const PDF = 'application/pdf';

// Only phones and tablets: a computer also has a share menu, but not WhatsApp in it.
const sharesFiles = () =>
  Boolean(window.matchMedia?.('(pointer: coarse)').matches && navigator.canShare?.({ files: [new File([], 'plan.pdf', { type: PDF })] }));

const toMenu = async (blob: Blob, name: string): Promise<ShareOutcome> => {
  try {
    await navigator.share({ files: [new File([blob], name, { type: PDF })] });
    return 'shared';
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    if (error instanceof DOMException && error.name === 'NotAllowedError') return 'tapAgain';
    saveFile(blob, name);
    return 'downloaded';
  }
};

/** Call it straight from the click: the tab for the chat can only be opened then. */
const shareFile = async ({ load, name, chatUrl }: ShareRequest): Promise<ShareOutcome> => {
  if (sharesFiles()) return toMenu(await load(), name);

  const tab = chatUrl ? window.open('', '_blank') : null;
  try {
    saveFile(await load(), name);
  } catch (error) {
    tab?.close();
    throw error;
  }
  if (!tab || !chatUrl) return 'downloaded';
  tab.opener = null;
  tab.location.replace(chatUrl);
  return 'chatOpened';
};

export { shareFile };
export type { ShareOutcome };
