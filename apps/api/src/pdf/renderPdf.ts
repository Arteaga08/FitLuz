import { renderToBuffer } from '@react-pdf/renderer';
import type { DocumentProps } from '@react-pdf/renderer';
import type { ReactElement } from 'react';

// The file only exists in memory: nothing is written to disk or cached.
const renderPdf = (document: ReactElement<DocumentProps>): Promise<Buffer> => renderToBuffer(document);

export { renderPdf };
