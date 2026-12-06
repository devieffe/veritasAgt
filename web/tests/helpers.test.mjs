import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createServer } from 'vite';

let vite;
let helpers;

before(async () => {
	vite = await createServer({
		server: { middlewareMode: true, hmr: false, ws: false },
		appType: 'custom',
		ssr: { noExternal: true },
	});
	helpers = await vite.ssrLoadModule('/src/helpers.js');
});

after(async () => {
	await vite?.close();
});

describe('JSONL parsing & security sanitization', () => {
	it('parses valid multi-line JSONL and skips blank lines', () => {
		const raw = [
			'{"id":"row-1","conversation":"user1: checked spacing","expected_categories":["claim_extraction"],"notes":"ui"}',
			'',
			'{"id":"row-2","conversation":"user2: maybe ready tomorrow","expected_categories":["uncertainty_calibration"]}',
		].join('\n');
		const rows = helpers.parseJsonlContents(raw);
		assert.equal(rows.length, 2);
		assert.equal(rows[0].id, 'row-1');
		assert.equal(helpers.validateDatasetRows(rows), '');
	});

	it('rejects malformed JSON with line number', () => {
		assert.throws(
			() => helpers.parseJsonlContents('{"id":"ok"}\n{not-json}'),
			/Line 2: invalid JSON/,
		);
	});

	it('strips prototype-pollution keys and sanitizes imported rows', () => {
		const poisoned = '{"id":"row-1","conversation":"user1: hello","expected_categories":["claim_extraction"],"__proto__":{"polluted":true},"extra":"ignored"}';
		const [parsed] = helpers.parseJsonlContents(poisoned);
		assert.equal(Object.hasOwn(parsed, '__proto__'), false);
		assert.equal(({}).polluted, undefined);

		const clean = helpers.sanitizeDatasetRow(parsed);
		assert.deepEqual(Object.keys(clean), ['id', 'conversation', 'expected_categories', 'notes']);
		assert.equal(clean.extra, undefined);
	});

	it('rejects invalid check IDs, duplicate IDs, and oversized strings', () => {
		assert.match(
			helpers.validateDatasetRows([
				{ id: 'dup', conversation: 'user1: hi', expected_categories: [] },
				{ id: 'dup', conversation: 'user2: hi', expected_categories: [] },
			]),
			/duplicate id "dup"/,
		);
		assert.match(
			helpers.validateDatasetRows([
				{ id: 'bad-check', conversation: 'user1: hi', expected_categories: ['nonexistent_check'] },
			]),
			/known check IDs/,
		);
		assert.match(
			helpers.validateDatasetRows([
				{ id: 'too-long', conversation: 'a'.repeat(25001), expected_categories: [] },
			]),
			/max 25000 chars/,
		);
	});
});

describe('Conversation parsing & cue highlighting', () => {
	it('splits speakers while keeping Correction lines attached to turns', () => {
		const turns = helpers.parseConversationTurns('user1: preview is open\nCorrection: preview is closed');
		assert.equal(turns.length, 1);
		assert.equal(turns[0].speaker, 'user1');
		assert.match(turns[0].body, /Correction: preview is closed/);
	});

	it('collects non-overlapping highlight matches', () => {
		const matches = helpers.collectHighlightMatches('actually the preview is open tomorrow', [
			'context_awareness',
			'contradiction_detection',
		]);
		assert.ok(matches.length >= 2);
		for (let i = 1; i < matches.length; i += 1) {
			assert.ok(matches[i].start >= matches[i - 1].end);
		}
	});
});
