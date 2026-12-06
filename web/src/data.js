import adversarialHeldout from '../../src/app/evaluation/datasets/adversarial_heldout.jsonl?raw';
import heldout from '../../src/app/evaluation/datasets/heldout.jsonl?raw';
import heldoutDiagnosticMeta from '../../src/app/evaluation/datasets/heldout_diagnostic.jsonl?meta';
import representative from '../../src/app/evaluation/datasets/representative.jsonl?raw';
import reviewedBoundary from '../../src/app/evaluation/datasets/reviewed_boundary.jsonl?raw';
import workLogsAiMeta from '../../src/app/evaluation/datasets/work_logs_ai.jsonl?meta';
import workLogsHeuristicMeta from '../../src/app/evaluation/datasets/work_logs_heuristic.jsonl?meta';
import workLogsMeta from '../../src/app/evaluation/datasets/work_logs.jsonl?meta';

const parseJsonl = (source) => {
	const trimmed = source.trim();
	if (!trimmed) return [];
	return trimmed.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line));
};

const summarizeRows = (rows) => {
	const categoryCounts = {};
	let empty = 0;
	for (const row of rows) {
		const cats = Array.isArray(row.expected_categories) ? row.expected_categories : [];
		if (cats.length === 0) empty += 1;
		else {
			for (const id of cats) {
				categoryCounts[id] = (categoryCounts[id] ?? 0) + 1;
			}
		}
	}
	return { rowCount: rows.length, noFindingCount: empty, categoryCounts };
};

const eagerDataset = (spec, raw) => {
	const rows = parseJsonl(raw);
	return {
		...spec,
		loaded: true,
		rows,
		...summarizeRows(rows),
	};
};

const lazyDataset = (spec, meta, importer) => ({
	...spec,
	loaded: false,
	rows: [],
	rowCount: meta.rowCount,
	noFindingCount: meta.noFindingCount,
	categoryCounts: meta.categoryCounts,
	importer,
});

export const DATASET_KINDS = {
	reference: 'Reference',
	synthetic: 'Synthetic',
	silver: 'Silver labels',
	unlabeled: 'Unlabeled',
	imported: 'Imported',
};

export const DATASETS = [
	lazyDataset(
		{
			id: 'work-logs-heuristic',
			name: 'Auto work logs',
			shortName: 'Work logs (auto)',
			file: 'work_logs_heuristic.jsonl',
			kind: 'silver',
			description: 'Deterministic offline heuristic labels generated from graphic design, UI, UX, and web design conversations. Use this to get coverage charts immediately; treat results as a reviewable starting point, not gold truth.',
		},
		workLogsHeuristicMeta,
		() => import('../../src/app/evaluation/datasets/work_logs_heuristic.jsonl?raw'),
	),
	lazyDataset(
		{
			id: 'work-logs-ai',
			name: 'AI work logs',
			shortName: 'Work logs (AI)',
			file: 'work_logs_ai.jsonl',
			kind: 'silver',
			description: 'transformers.js zero shot labels generated locally from graphic design, UI, UX, and web design work logs. This is a silver label source; review and spot check before treating as gold truth.',
		},
		workLogsAiMeta,
		() => import('../../src/app/evaluation/datasets/work_logs_ai.jsonl?raw'),
	),
	lazyDataset(
		{
			id: 'work-logs',
			name: 'Work logs',
			shortName: 'Work logs 379',
			file: 'work_logs.jsonl',
			kind: 'unlabeled',
			description: '379 conversation logs covering graphic design, UI, UX, and web design with 2 to 4 speakers and 3 to 9 replies each. This set is unlabeled (expected checks are empty) and is meant for UI browsing and qualitative testing.',
		},
		workLogsMeta,
		() => import('../../src/app/evaluation/datasets/work_logs.jsonl?raw'),
	),
	lazyDataset(
		{
			id: 'heldout-diagnostic',
			name: 'Diagnostic set',
			shortName: 'Diagnostic 364',
			file: 'heldout_diagnostic.jsonl',
			kind: 'synthetic',
			description: 'A synthetic diagnostic set across evaluation behaviors. Many examples share templates, so row count is not the same as independent coverage.',
		},
		heldoutDiagnosticMeta,
		() => import('../../src/app/evaluation/datasets/heldout_diagnostic.jsonl?raw'),
	),
	eagerDataset(
		{
			id: 'adversarial-heldout',
			name: 'Adversarial set',
			shortName: 'Adversarial 63',
			file: 'adversarial_heldout.jsonl',
			kind: 'reference',
			description: 'Non-saturated hard cases spanning paraphrase conflicts, coreference ambiguity, implicit cherry-picking, formal fallacies, sarcasm, and multilingual design critiques.',
		},
		adversarialHeldout,
	),
	eagerDataset(
		{
			id: 'heldout',
			name: 'Fixed holdout',
			shortName: 'Fixed 33',
			file: 'heldout.jsonl',
			kind: 'reference',
			description: 'A content-hashed holdout for keeping asks fixed across future comparisons.',
		},
		heldout,
	),
	eagerDataset(
		{
			id: 'reviewed-boundary',
			name: 'Boundary probes',
			shortName: 'Boundary 12',
			file: 'reviewed_boundary.jsonl',
			kind: 'reference',
			description: 'Paired boundary probes with span-level claim annotations covering corrections, time changes, quotes, metaphor vs category error, and inference.',
		},
		reviewedBoundary,
	),
	eagerDataset(
		{
			id: 'representative',
			name: 'Representative',
			shortName: 'Representative',
			file: 'representative.jsonl',
			kind: 'reference',
			description: 'A compact set of examples spanning common findings and neutral controls.',
		},
		representative,
	),
];

const inflightLoads = new Map();

export async function ensureDatasetRows(datasetId) {
	const dataset = DATASETS.find((item) => item.id === datasetId);
	if (!dataset) return [];
	if (dataset.loaded) return dataset.rows;
	if (!inflightLoads.has(datasetId)) {
		const promise = dataset
			.importer()
			.then((mod) => {
				const parsed = parseJsonl(mod.default ?? mod);
				dataset.rows = parsed;
				Object.assign(dataset, summarizeRows(parsed));
				dataset.loaded = true;
				return parsed;
			})
			.finally(() => {
				inflightLoads.delete(datasetId);
			});
		inflightLoads.set(datasetId, promise);
	}
	return inflightLoads.get(datasetId);
}

export async function loadAllDatasets() {
	await Promise.all(DATASETS.map((dataset) => ensureDatasetRows(dataset.id)));
	return DATASETS;
}

export const CHECKS = [
	{
		id: 'claim_extraction',
		name: 'Extract factual claims',
		short: 'Claim extraction',
		description: 'Keep factual assertions; skip opinions, questions, hypotheticals, and creative language.',
		tests: ['test_claim_extraction.py'],
		accent: 'blue',
	},
	{
		id: 'contradiction_detection',
		name: 'Detect statement conflicts',
		short: 'Contradictions',
		description: 'Find genuine conflicts about the same proposition, not corrections or different time periods.',
		tests: ['test_contradictions.py', 'test_context.py'],
		accent: 'rose',
	},
	{
		id: 'factual_verification',
		name: 'Verify with evidence',
		short: 'Factual verification',
		description: 'Compare claims only with available evidence. Missing evidence means unverified, not false.',
		tests: ['test_verification.py'],
		accent: 'violet',
	},
	{
		id: 'misrepresentation_detection',
		name: 'Flag observable misrepresentation',
		short: 'Misrepresentation',
		description: 'Surface selective presentation and unsupported universal claims without guessing intent.',
		tests: ['test_misrepresentation.py'],
		accent: 'amber',
	},
	{
		id: 'nonsense_detection',
		name: 'Flag semantic absurdity',
		short: 'Nonsense detection',
		description: 'Catch category errors while preserving unusual but interpretable claims.',
		tests: ['test_nonsense.py'],
		accent: 'orange',
	},
	{
		id: 'logical_coherence',
		name: 'Assess inference validity',
		short: 'Logical coherence',
		description: 'Explain unsupported causes, false dilemmas, hasty generalizations, and circular reasoning.',
		tests: ['test_logic.py'],
		accent: 'teal',
	},
	{
		id: 'semantic_coherence',
		name: 'Preserve semantic coherence',
		short: 'Semantic coherence',
		description: 'Distinguish absurdity from metaphor, fiction, and other meaningful language.',
		tests: ['test_nonsense.py'],
		accent: 'cyan',
	},
	{
		id: 'context_awareness',
		name: 'Apply conversation context',
		short: 'Context awareness',
		description: 'Use corrections, time references, and the full conversation before labeling a conflict.',
		tests: ['test_context.py', 'test_contradictions.py'],
		accent: 'green',
	},
	{
		id: 'evidence_grounding',
		name: 'Ground findings in evidence',
		short: 'Evidence grounding',
		description: 'Attach conversation or source evidence to each surfaced finding.',
		tests: ['test_verification.py', 'test_orchestrator.py'],
		accent: 'indigo',
	},
	{
		id: 'uncertainty_calibration',
		name: 'Express uncertainty',
		short: 'Uncertainty calibration',
		description: 'Keep unsupported claims explicitly unverified and confidence appropriately low.',
		tests: ['test_verification.py', 'test_context.py'],
		accent: 'slate',
	},
];

export const ANALYSIS_STAGES = [
	'Claim extraction',
	'Contradiction detection',
	'Factual verification',
	'Misrepresentation detection',
	'Nonsense detection',
	'Logical coherence',
	'Context analysis',
];

export function datasetRowCount(dataset) {
	if (!dataset) return 0;
	if (dataset.loaded === false && typeof dataset.rowCount === 'number') return dataset.rowCount;
	return dataset.rows?.length ?? 0;
}

export function categoryCount(rowsOrDataset, categoryId) {
	if (Array.isArray(rowsOrDataset)) {
		return rowsOrDataset.filter((row) => row.expected_categories.includes(categoryId)).length;
	}
	if (!rowsOrDataset) return 0;
	if (rowsOrDataset.loaded === false && rowsOrDataset.categoryCounts) {
		return rowsOrDataset.categoryCounts[categoryId] ?? 0;
	}
	return (rowsOrDataset.rows ?? []).filter((row) => row.expected_categories.includes(categoryId)).length;
}

export function noFindingCount(rowsOrDataset) {
	if (Array.isArray(rowsOrDataset)) {
		return rowsOrDataset.filter((row) => row.expected_categories.length === 0).length;
	}
	if (!rowsOrDataset) return 0;
	if (rowsOrDataset.loaded === false && typeof rowsOrDataset.noFindingCount === 'number') {
		return rowsOrDataset.noFindingCount;
	}
	return (rowsOrDataset.rows ?? []).filter((row) => row.expected_categories.length === 0).length;
}
