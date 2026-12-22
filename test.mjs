import assert from 'node:assert/strict';
import test from 'node:test';
import { auditBankStatementPdf } from './cli.mjs';

test('classifies native digital bank statement with ToUnicode fonts as READY', () => {
	const pdf = Buffer.from(
		`%PDF-1.7
1 0 obj
<< /Type /Page >>
endobj
2 0 obj
<< /Type /Font /Subtype /Type0 /ToUnicode 3 0 R >>
endobj
trailer
<< /Root 1 0 R >>
%%EOF
`,
		'latin1'
	);
	const res = auditBankStatementPdf(pdf);
	assert.equal(res.pageCount, 1);
	assert.equal(res.fontCount, 1);
	assert.equal(res.hasToUnicode, true);
	assert.equal(res.extractionMode, 'native-text');
	assert.equal(res.findings.length, 0);
});

test('flags scanned image-only statements and encrypted PDFs accurately', () => {
	const scanned = Buffer.from(
		'%PDF-1.7\n1 0 obj << /Type /Page >> endobj\n2 0 obj << /Subtype /Image >> endobj\n%%EOF\n',
		'latin1'
	);
	const scanRes = auditBankStatementPdf(scanned);
	assert.equal(scanRes.extractionMode, 'scanned-raster-ocr-required');

	const locked = Buffer.from(
		'%PDF-1.7\n1 0 obj << /Type /Page >> endobj\ntrailer << /Encrypt 5 0 R >>\n%%EOF\n',
		'latin1'
	);
	const lockRes = auditBankStatementPdf(locked);
	assert.equal(lockRes.isEncrypted, true);
	assert.equal(lockRes.extractionMode, 'password-locked');
});

test('rejects non-PDF buffer', () => {
	assert.throws(() => auditBankStatementPdf(Buffer.from('CSV,not,PDF')), /%PDF-/);
});
