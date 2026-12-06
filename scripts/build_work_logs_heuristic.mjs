import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SOURCE = path.resolve(__dirname, '../src/app/evaluation/datasets/work_logs.jsonl');
const TARGET = path.resolve(__dirname, '../src/app/evaluation/datasets/work_logs_heuristic.jsonl');
const DEFAULT_LIMIT = 284;

const CORRECTION_RE = /\b(actually|correction:|i\s+mean(t)?|sorry,?\s+i\s+misread)\b/i;
const MISREPRESENTATION_RE = /\b(i\s+never\s+said\s+that|you\s+never\s+said\s+that|selective|overstated)\b/i;
const UNCERTAINTY_RE = /\b(maybe|probably|i\s+think|not\s+sure|unsure|guess)\b/i;
const OVERCONFIDENT_RE = /\b(100%|definitely|for\s+sure|no\s+doubt|guarantee)\b/i;
const EVIDENCE_RE = /\b(see\s+attached|attachment|screenshot|link|http[s]?:\/\/|changelog|figma)\b/i;

const ANTONYM_PAIRS = [
	['yes', 'no'],
	['open', 'closed'],
	['on', 'off'],
	['true', 'false'],
	['full', 'empty'],
	['here', 'there'],
];

function labelConversation(conversation) {
	const text = (conversation ?? '').trim();
	if (!text) return [];
	const lowered = text.toLowerCase();
	const labels = new Set();

	if (/(\b(is|are|was|were|will|did|sent|built|updated|verified|meant|bringing)\b)/i.test(text) || /\d/.test(text)) {
		labels.add('claim_extraction');
	}
	if (CORRECTION_RE.test(text)) {
		labels.add('context_awareness');
	}
	if (MISREPRESENTATION_RE.test(text)) {
		labels.add('misrepresentation_detection');
		labels.add('factual_verification');
	}
	if (EVIDENCE_RE.test(text)) {
		labels.add('evidence_grounding');
	}
	if (UNCERTAINTY_RE.test(text) || OVERCONFIDENT_RE.test(text)) {
		labels.add('uncertainty_calibration');
	}
	if (/(\b(today|tomorrow|yesterday|at\s+\d|am|pm|\d{1,2}:\d{2})\b)/i.test(text) || /(\b(schema|bundle|breakpoint|preview|metrics|changelog|tokens)\b)/i.test(text)) {
		labels.add('factual_verification');
	}
	for (const [left, right] of ANTONYM_PAIRS) {
		const leftRe = new RegExp(`\\b${left.replaceAll(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'i');
		const rightRe = new RegExp(`\\b${right.replaceAll(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'i');
		if (leftRe.test(lowered) && rightRe.test(lowered)) {
			labels.add('contradiction_detection');
			break;
		}
	}

	const letters = [...text].filter((ch) => /[a-z]/i.test(ch)).length;
	if (letters > 0) {
		const nonLetters = text.length - letters;
		if (nonLetters / text.length > 0.45) {
			labels.add('nonsense_detection');
			labels.add('semantic_coherence');
		}
	}

	return [...labels].sort();
}

async function main() {
	const raw = await fs.readFile(SOURCE, 'utf8');
	const lines = raw.split(/\r?\n/).filter(Boolean).slice(0, DEFAULT_LIMIT);
	const out = [];
	for (const line of lines) {
		const item = JSON.parse(line);
		out.push(
			JSON.stringify({
				...item,
				notes: String(item.notes ?? '').replace('(unlabeled)', '(heuristic labeled)'),
				expected_categories: labelConversation(item.conversation),
			}),
		);
	}
	await fs.writeFile(TARGET, out.join('\n') + '\n', 'utf8');
	console.log(`wrote ${out.length} heuristic-labeled rows to ${TARGET}`);
}

await main();
