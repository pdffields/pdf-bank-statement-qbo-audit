# pdf-bank-statement-qbo-audit

Zero-dependency Node.js (`>=18`) MIT CLI to preflight PDF bank and credit card statements before QuickBooks Web Connect (`.QBO`) or Excel conversion. Detects native digital text vs scanned image-only statements requiring OCR, `/Encrypt` password locks, `/ToUnicode` CMap font tables, page counts, incremental `%%EOF` revisions, and metadata headers.

Need to convert bank statement PDFs to QuickBooks `.QBO` locally in your browser with zero file uploads? Use the web companion at **[pdffields.com/pdf-to-qbo](https://www.pdffields.com/pdf-to-qbo)**.

## Quick Start

```bash
node cli.mjs statement.pdf
node cli.mjs statement.pdf --json
```

## Run Tests

```bash
npm test
```

## License

MIT License - Copyright (c) 2026 [PDFFields](https://www.pdffields.com)
