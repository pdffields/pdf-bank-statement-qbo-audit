#!/usr/bin/env node
/**
 * pdf-bank-statement-qbo-audit
 * Zero-dependency MIT CLI to preflight PDF bank & credit card statements before QuickBooks (.QBO)
 * or Excel conversion: checks page count, encryption locks, digital text vs scanned image streams,
 * embedded fonts, incremental revisions, and residual metadata.
 *
 * Web companion (convert PDF bank statements to QuickBooks .QBO locally in browser RAM):
 * https://www.pdffields.com/pdf-to-qbo
 */

import fs from 'node:fs';
import path from 'node:path';

export const MAX_FILE_BYTES = 50 * 1024 * 1024;

export function auditBankStatementPdf(buffer) {
	if (!Buffer.isBuffer(buffer) && !(buffer instanceof Uint8Array)) {
		throw new Error('Input must be a Buffer or Uint8Array.');
	}
	if (buffer.byteLength === 0) throw new Error('Input PDF is empty.');
	if (buffer.byteLength > MAX_FILE_BYTES) {
		throw new Error('Input exceeds 50 MB limit.');
	}
	const head = Buffer.from(buffer.subarray(0, 1024)).toString('latin1');
	if (!head.includes('%PDF-')) {
		throw new Error('Invalid PDF: %PDF- header not found.');
	}

	const raw = Buffer.from(buffer).toString('latin1');
	const pageCount = (raw.match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
	const fontCount = (raw.match(/\/Type\s*\/Font\b/g) || []).length;
	const imageXObjectCount = (raw.match(/\/Subtype\s*\/Image\b/g) || []).length;
	const hasToUnicode = /\/ToUnicode\b/.test(raw);
	const isEncrypted = /\/Encrypt\b/.test(raw);
	const eofCount = (raw.match(/%%EOF/g) || []).length;
	const hasInfoRef = /\/Info\s+\d+\s+\d+\s+R\b/.test(raw);
	const hasXmpMetadata = /\/Type\s*\/Metadata\b|<x:xmpmeta\b/.test(raw);

	let extractionMode = 'native-text';
	if (isEncrypted) {
		extractionMode = 'password-locked';
	} else if (fontCount === 0 && imageXObjectCount > 0) {
		extractionMode = 'scanned-raster-ocr-required';
	} else if (fontCount > 0 && imageXObjectCount >= Math.max(1, pageCount)) {
		extractionMode = 'hybrid-text-and-images';
	}

	const findings = [];
	if (isEncrypted) {
		findings.push('Statement PDF is encrypted (/Encrypt); unlock password locally before parsing transactions.');
	}
	if (extractionMode === 'scanned-raster-ocr-required') {
		findings.push(`Scanned image-only statement detected (${imageXObjectCount} image XObject(s), 0 fonts); OCR is required before QBO conversion.`);
	}
	if (fontCount > 0 && !hasToUnicode) {
		findings.push('Fonts present without /ToUnicode CMap tables; verify custom glyph encodings during extraction.');
	}
	if (eofCount > 1) {
		findings.push(`Multiple incremental %%EOF revisions detected (${eofCount}).`);
	}
	if (hasInfoRef || hasXmpMetadata) {
		findings.push('Statement contains /Info or XMP metadata headers.');
	}

	return {
		fileBytes: buffer.byteLength,
		pageCount,
		fontCount,
		imageXObjectCount,
		hasToUnicode,
		isEncrypted,
		eofCount,
		hasInfoRef,
		hasXmpMetadata,
		extractionMode,
		findings
	};
}

function runCli(argv) {
	const args = argv.slice(2);
	if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
		console.log(`pdf-bank-statement-qbo-audit v1.0.0
Preflight PDF bank statements before QuickBooks (.QBO) conversion.

Usage:
  node cli.mjs <statement.pdf> [--json]

Web companion (convert PDF bank statements to QuickBooks .QBO locally in browser RAM):
  https://www.pdffields.com/pdf-to-qbo`);
		process.exit(0);
	}
	const jsonOut = args.includes('--json');
	const filePath = args.find((a) => !a.startsWith('-'));
	if (!filePath) {
		console.error('Error: missing input PDF path.');
		process.exit(1);
	}
	const report = auditBankStatementPdf(fs.readFileSync(path.resolve(filePath)));
	if (jsonOut) {
		console.log(JSON.stringify(report, null, 2));
		process.exit(report.isEncrypted ? 2 : 0);
	}
	console.log(`File:   ${path.basename(filePath)} (${report.fileBytes} bytes, ${report.pageCount} page(s))`);
	console.log(`Mode:   ${report.extractionMode} (fonts=${report.fontCount}, images=${report.imageXObjectCount}, toUnicode=${report.hasToUnicode})`);
	console.log(`Status: encrypted=${report.isEncrypted} | %%EOF=${report.eofCount} | /Info=${report.hasInfoRef} | XMP=${report.hasXmpMetadata}`);
	if (report.findings.length > 0) {
		console.log('Findings:');
		for (const f of report.findings) console.log(`  - ${f}`);
	} else {
		console.log('Result: READY for direct digital PDF-to-QBO extraction');
	}
}

if (import.meta.url === `file://${process.argv[1]}`) {
	runCli(process.argv);
}
