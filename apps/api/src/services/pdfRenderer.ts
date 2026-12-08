import type { DocumentProps } from '@react-pdf/renderer';
import { createElement } from 'react';
import type { ReactElement } from 'react';
import type { Logger } from '../config/logger';
import { DEFAULT_ACCENT_COLOR } from '../config/pdf';
import type { Logo, LogoFetcher } from '../integrations/logo/fetchLogo';
import { LogoProbeDocument } from '../pdf/documents/LogoProbeDocument';
import { renderPdf } from '../pdf/renderPdf';
import type { Branding } from '../pdf/types';
import { Settings } from '../models/Settings';
import { SINGLETON } from './settingsStore';

type PdfRendererDeps = { fetchLogo: LogoFetcher; logger: Pick<Logger, 'warn'>; render?: typeof renderPdf };
type DocumentBuilder = (branding: Branding) => ReactElement;

// Read only: asking for a PDF never creates the settings document.
const readBranding = async (fetchLogo: LogoFetcher): Promise<Branding> => {
  const settings = await Settings.findOne(SINGLETON).select('clinicName primaryColor logo').lean();
  return {
    clinicName: settings?.clinicName ?? '',
    color: settings?.primaryColor ?? DEFAULT_ACCENT_COLOR,
    logo: await fetchLogo(settings?.logo ?? null),
  };
};

// Puts the practitioner's identity on a document and renders it. A broken logo must not cost her the file.
const createPdfRenderer = ({ fetchLogo, logger, render = renderPdf }: PdfRendererDeps) => {
  return async (build: DocumentBuilder): Promise<Buffer> => {
    const branding = await readBranding(fetchLogo);
    const attempt = (current: Branding) => render(build(current) as ReactElement<DocumentProps>);
    const breaksAlone = (logo: Logo): Promise<boolean> =>
      render(createElement(LogoProbeDocument, { logo }) as ReactElement<DocumentProps>).then(
        () => false,
        () => true,
      );
    try {
      return await attempt(branding);
    } catch (error) {
      // A second full render costs as much as the first: only when the logo fails on its own.
      if (!branding.logo || !(await breaksAlone(branding.logo))) throw error;
      logger.warn({ errorName: error instanceof Error ? error.name : 'unknown' }, 'pdf rendered without logo');
      return attempt({ ...branding, logo: null });
    }
  };
};

type PdfRenderer = ReturnType<typeof createPdfRenderer>;

export { createPdfRenderer };
export type { PdfRenderer };
