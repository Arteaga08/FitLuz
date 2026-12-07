// What the PDF components receive: text already formatted. They never read the database or format values.
type PdfTable = { columns: string[]; rows: string[][]; footer?: string[] };
type PdfField = { label: string; value: string };
type PdfSection = { title: string; fields: PdfField[] };

export type { PdfField, PdfSection, PdfTable };
