import type { Response } from 'express';

// The file is built in memory and streamed once: nothing is written to disk or cached.
const sendCsv = (res: Response, filename: string, csv: string): void => {
  res.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'no-store',
  });
  res.status(200).send(csv);
};

export { sendCsv };
