import type { Response } from 'express';

type PdfFile = { pdf: Buffer; filename: string };

// Same contract as sendCsv: built in memory, sent once, never written to disk or cached.
const sendPdf = (res: Response, { pdf, filename }: PdfFile): void => {
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'no-store',
  });
  res.status(200).send(pdf);
};

export { sendPdf };
export type { PdfFile };
