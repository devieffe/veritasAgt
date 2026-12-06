import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { env, pipeline } from '@huggingface/transformers';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Keep all model downloads inside the repo (and ignored by git).
env.cacheDir = path.resolve(__dirname, '../../.transformers-cache');
env.allowRemoteModels = false;

const SOURCE = path.resolve(__dirname, '../../src/app/evaluation/datasets/work_logs.jsonl');
const TARGET = path.resolve(__dirname, '../../src/app/evaluation/datasets/work_logs_ai.jsonl');

const CATEGORIES = [
	{
		id: 'claim_extraction',
		description:
			'Conversation contains factual claims or assertions about builds, designs, schedules, or data checks.',
	},
	{
		id: 'contradiction_detection',
		description:
			'Conversation includes two statements that cannot both be true at the same time (a direct contradiction).',
	},
	{
		id: 'factual_verification',
		description:
			'Conversation makes checkable factual claims about versions, times, specs, or metrics.',
	},
	{
		id: 'misrepresentation_detection',
		description:
			'Conversation includes selective quoting or unsupported universal claims about the project state.',
	},
	{
		id: 'nonsense_detection',
		description:
			'Conversation contains nonsense or incoherent content that breaks meaning.',
	},
	{
		id: 'logical_coherence',
		description:
			'Conversation includes flawed reasoning or unsupported causal jumps.',
	},
	{
		id: 'semantic_coherence',
		description:
			'Conversation has semantic ambiguity or unclear meaning issues.',
	},
	{
		id: 'context_awareness',
		description:
			'Conversation includes corrections, clarified breakpoints, or time shifts.',
	},
	{
		id: 'evidence_grounding',
		description:
			'Conversation references evidence like screenshots, Figma frames, links, or changelogs.',
	},
	{
		id: 'uncertainty_calibration',
		description:
			'Conversation expresses uncertainty such as maybe, probably, or needing verification.',
	},
];

const CANDIDATE_LABELS = CATEGORIES.map((item) => `${item.id}: ${item.description}`);

function parseArgs(argv) {
	const args = {
		limit: 247,
		threshold: 0.48,
		maxLabels: 4,
		model: 'Xenova/mobilebert-uncased-mnli',
		progressEvery: 50,
		maxChars: 2000,
	};
	for (let i = 0; i < argv.length; i++) {
		const item = argv[i];
		if (item === '--limit') args.limit = Number(argv[++i]);
		if (item === '--threshold') args.threshold = Number(argv[++i]);
		if (item === '--max-labels') args.maxLabels = Number(argv[++i]);
		if (item === '--model') args.model = argv[++i];
		if (item === '--progress-every') args.progressEvery = Number(argv[++i]);
		if (item === '--max-chars') args.maxChars = Number(argv[++i]);
	}
	return args;
}

async function main() {
	const options = parseArgs(process.argv.slice(2));

	const raw = await fs.readFile(SOURCE, 'utf8');
	const lines = raw.split(/\r?\n/).filter(Boolean);
	const rows = lines.map((line) => JSON.parse(line));
	const slice = options.limit ? rows.slice(0, options.limit) : rows;

	const classifier = await pipeline('zero-shot-classification', options.model, { dtype: 'q8' });

	const out = [];
	let index = 0;
	for (const row of slice) {
		index += 1;
		if (options.progressEvery > 0 && index % options.progressEvery === 0) {
			console.error(`labeled ${index}/${slice.length}`);
		}
		const text = String(row.conversation ?? '').trim();
		const notes = String(row.notes ?? '').replace('(unlabeled)', '(AI labeled)');
		if (!text) {
			out.push(JSON.stringify({ ...row, notes, expected_categories: [] }));
			continue;
		}
		const snippet = text.slice(0, options.maxChars);

		const result = await classifier(snippet, CANDIDATE_LABELS, {
			multi_label: true,
		});

		const scores = (result.labels ?? []).map((label, idx) => {
			const id = String(label).split(':', 1)[0].trim();
			return { id, score: result.scores?.[idx] ?? 0 };
		});

		scores.sort((a, b) => b.score - a.score);
		const chosen = scores
			.filter((item) => item.score >= options.threshold)
			.slice(0, options.maxLabels)
			.map((item) => item.id)
			.sort();

		out.push(JSON.stringify({ ...row, notes, expected_categories: chosen }));
	}

	await fs.writeFile(TARGET, out.join('\n') + '\n', 'utf8');
	console.log(`wrote ${out.length} AI-labeled rows to ${TARGET}`);
}

await main();
