import { describe, expect, it } from 'vitest';
import { toCsv } from '../../src/utils/csv';

const BOM = '﻿';

describe('toCsv', () => {
  it('starts with a BOM, quotes every field and ends rows with CRLF', () => {
    expect(toCsv(['Nombre', 'Peso'], [['Ana', 60.5]])).toBe(`${BOM}"Nombre","Peso"\r\n"Ana","60.5"\r\n`);
  });

  it('doubles quotes and keeps line breaks inside a quoted cell', () => {
    const csv = toCsv(['Notas'], [['dijo "hola"\nadiós']]);
    expect(csv).toContain('"dijo ""hola""\nadiós"');
  });

  it('renders null and undefined as empty cells', () => {
    expect(toCsv(['a', 'b'], [[null, undefined]])).toContain('"",""');
  });

  it.each(['=SUM(A1)', '+52 55', '-1+1', '@cmd', '\tx', '\rx'])('neutralizes text starting with %j', (text) => {
    expect(toCsv(['x'], [[text]])).toContain(`"'${text.replace(/"/g, '""')}"`);
  });

  it('does not touch numbers, including negative ones', () => {
    const csv = toCsv(['x'], [[-3.5], [0]]);
    expect(csv).toContain('"-3.5"');
    expect(csv).not.toContain("'-3.5");
    expect(csv).toContain('"0"');
  });

  it('leaves safe text unchanged', () => {
    expect(toCsv(['x'], [['María']])).toContain('"María"');
  });

  it('neutralizes formula-like headers too', () => {
    expect(toCsv(['=bad'], [])).toContain(`"'=bad"`);
  });
});
