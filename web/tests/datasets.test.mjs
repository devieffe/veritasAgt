import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createServer } from 'vite';

let vite;
let dataMod;

before(async () => {
	vite = await createServer({
		server: { middlewareMode: true, hmr: false, ws: false },
		appType: 'custom',
		ssr: { noExternal: true },
	});
	dataMod = await vite.ssrLoadModule('/src/data.js');
});

after(async () => {
	await vite?.close();
});

describe('Bundled datasets integrity', () => {
	it('preloads lightweight counts while lazy-loading heavy datasets cleanly', async () => {
		const initialLoaded = Object.fromEntries(dataMod.DATASETS.map((d) => [d.file, Boolean(d.loaded)]));
		assert.deepEqual(initialLoaded, {
			'work_logs_heuristic.jsonl': false,
			'work_logs_ai.jsonl': false,
			'work_logs.jsonl': false,
			'heldout_diagnostic.jsonl': false,
			'adversarial_heldout.jsonl': true,
			'heldout.jsonl': true,
			'reviewed_boundary.jsonl': true,
			'representative.jsonl': true,
		});

		await dataMod.loadAllDatasets();
		const counts = Object.fromEntries(dataMod.DATASETS.map((d) => [d.file, d.rows.length]));
		assert.deepEqual(counts, {
			'work_logs_heuristic.jsonl': 284,
			'work_logs_ai.jsonl': 247,
			'work_logs.jsonl': 379,
			'heldout_diagnostic.jsonl': 364,
			'adversarial_heldout.jsonl': 63,
			'heldout.jsonl': 33,
			'reviewed_boundary.jsonl': 12,
			'representative.jsonl': 5,
		});
		for (const count of Object.values(counts)) {
			assert.notEqual(count, 400);
			assert.notEqual(count, 450);
			assert.notEqual(count, 500);
		}
	});

	it('ensures every dataset has unique IDs, valid category IDs, and zero human branding', async () => {
		await dataMod.loadAllDatasets();
		const validChecks = new Set(dataMod.CHECKS.map((c) => c.id));
		for (const dataset of dataMod.DATASETS) {
			const metaText = `${dataset.id} ${dataset.name} ${dataset.shortName} ${dataset.file} ${dataset.description}`;
			assert.equal(/human/i.test(metaText), false, `Found 'human' in metadata of ${dataset.id}`);
			const ids = new Set();
			for (const row of dataset.rows) {
				assert.equal(ids.has(row.id), false, `Duplicate id ${row.id} in ${dataset.id}`);
				ids.add(row.id);
				for (const checkId of row.expected_categories) {
					assert.ok(validChecks.has(checkId), `Unknown check ${checkId} in ${dataset.id}:${row.id}`);
				}
			}
		}
	});

	it('ensures work logs are dash-free and cover graphic design, ui, ux, and web design', async () => {
		await dataMod.loadAllDatasets();
		const workLogs = dataMod.DATASETS.find((d) => d.id === 'work-logs');
		assert.ok(workLogs);
		const seenTopics = new Set();
		for (const row of workLogs.rows) {
			const text = `${row.conversation}\n${row.notes}`;
			assert.equal(/[-—–]/.test(text), false, `Dash found in ${row.id}`);
			const match = row.notes.match(/topic=([^.]+)/);
			assert.ok(match, `Missing topic in ${row.id}`);
			seenTopics.add(match[1]);
		}
		assert.deepEqual([...seenTopics].sort(), ['graphic design', 'ui', 'ux', 'web design']);
	});
});
