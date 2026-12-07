import { Document, Page, Text } from '@react-pdf/renderer';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { renderPdf } from '../../src/pdf/renderPdf';

describe('renderPdf', () => {
  it('returns a PDF buffer', async () => {
    const buffer = await renderPdf(createElement(Document, null, createElement(Page, null, createElement(Text, null, 'Hola'))));
    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });
});
