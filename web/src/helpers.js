import { CHECKS, DATASETS } from './data.js';

const UPLOADED_DATASETS_KEY = 'veritas.uploaded-datasets.v1';
const SIDEBAR_WIDTH_KEY = 'veritas.sidebar-width.v1';
const SPLIT_RATIO_KEY = 'veritas.split-ratio.v1';
const THEME_KEY = 'veritas.theme.v1';
const COLOR_MODE_KEY = 'veritas.color-mode.v1';

export const THEME_OPTIONS = [
	{ id: 'google', label: 'Init', lightBg: '#ffffff', darkBg: '#131314' },
	{ id: 'ux', label: 'Beige', lightBg: '#faf9f6', darkBg: '#0e1116' },
	{ id: 'monochrome', label: 'B/w', lightBg: '#ffffff', darkBg: '#050505' },
	{ id: 'plum', label: 'Violet', lightBg: '#ffffff', darkBg: '#110c15' },
	{ id: 'cyber-beige', label: 'Edge', lightBg: '#f4ece0', darkBg: '#16110d' },
];

export const DEFAULT_THEME = 'google';
export const DEFAULT_COLOR_MODE = 'light';

export const appPath = (route = '/') => `${import.meta.env.BASE_URL}${route.replace(/^\/+/, '')}`;

export const currentRoute = () => {
	const pathname = window.location.pathname;
	const base = import.meta.env.BASE_URL;
	const raw = pathname.startsWith(base) ? pathname.slice(base.length) : pathname.replace(/^\/+/, '');
	const trimmed = raw.replace(/^\/+|\/+$/g, '');
	return trimmed ? `/${trimmed}/` : '/';
};

export const datasetFromUrl = (datasets = DATASETS) => {
	const id = new URLSearchParams(window.location.search).get('set');
	return datasets.some((dataset) => dataset.id === id) ? id : '';
};

export const checkFromUrl = () => {
	const id = new URLSearchParams(window.location.search).get('check');
	return CHECKS.some((check) => check.id === id) ? id : '';
};

const MAX_IMPORT_ROWS = 5000;
const MAX_CONVERSATION_CHARS = 25000;
const MAX_NOTES_CHARS = 2000;
const MAX_ID_CHARS = 120;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const validateDatasetRows = (rows) => {
	if (!Array.isArray(rows) || rows.length === 0) return 'The file has no data rows.';
	if (rows.length > MAX_IMPORT_ROWS) return `Dataset exceeds maximum of ${MAX_IMPORT_ROWS} rows.`;
	const validCheckIds = new Set(CHECKS.map((check) => check.id));
	const seenIds = new Set();
	for (let index = 0; index < rows.length; index += 1) {
		const row = rows[index];
		const line = index + 1;
		if (!row || typeof row !== 'object' || Array.isArray(row)) return `Line ${line}: expected a JSON object.`;
		if (typeof row.id !== 'string' || !row.id.trim() || row.id.length > MAX_ID_CHARS) {
			return `Line ${line}: "id" must be a non-empty string (max ${MAX_ID_CHARS} chars).`;
		}
		if (seenIds.has(row.id)) return `Line ${line}: duplicate id "${row.id}".`;
		seenIds.add(row.id);
		if (
			typeof row.conversation !== 'string' ||
			!row.conversation.trim() ||
			row.conversation.length > MAX_CONVERSATION_CHARS
		) {
			return `Line ${line}: "conversation" must be a non-empty string (max ${MAX_CONVERSATION_CHARS} chars).`;
		}
		if (
			!Array.isArray(row.expected_categories) ||
			row.expected_categories.some((id) => typeof id !== 'string' || !validCheckIds.has(id))
		) {
			return `Line ${line}: "expected_categories" must be an array of known check IDs.`;
		}
		if (
			row.notes !== undefined &&
			row.notes !== null &&
			(typeof row.notes !== 'string' || row.notes.length > MAX_NOTES_CHARS)
		) {
			return `Line ${line}: "notes" must be a string (max ${MAX_NOTES_CHARS} chars) when provided.`;
		}
	}
	return '';
};

export const sanitizeDatasetRow = (row) => {
	const safe = {
		id: String(row.id).trim(),
		conversation: String(row.conversation),
		expected_categories: [...new Set(row.expected_categories.map(String))],
		notes: typeof row.notes === 'string' ? row.notes : '',
	};
	if (Array.isArray(row.expected_claims)) {
		safe.expected_claims = row.expected_claims
			.filter(
				(pair) =>
					Array.isArray(pair) &&
					pair.length === 2 &&
					Number.isInteger(pair[0]) &&
					Number.isInteger(pair[1]) &&
					pair[0] >= 0 &&
					pair[1] > pair[0],
			)
			.map(([start, end]) => [start, end]);
	}
	if (Array.isArray(row.expected_findings)) {
		safe.expected_findings = row.expected_findings
			.filter((item) => item && typeof item === 'object' && typeof item.category === 'string' && typeof item.text === 'string')
			.map((item) => ({ category: item.category, text: item.text }));
	}
	return safe;
};

export const parseJsonlContents = (contents) => {
	const rows = [];
	const lines = String(contents ?? '').split(/\r?\n/);
	for (let index = 0; index < lines.length; index += 1) {
		const line = lines[index];
		if (!line.trim()) continue;
		if (rows.length >= MAX_IMPORT_ROWS) {
			throw new Error(`Dataset exceeds maximum of ${MAX_IMPORT_ROWS} rows.`);
		}
		try {
			rows.push(
				JSON.parse(line, (key, value) => (FORBIDDEN_KEYS.has(key) ? undefined : value)),
			);
		} catch {
			throw new Error(`Line ${index + 1}: invalid JSON.`);
		}
	}
	return rows;
};

export const loadUploadedDatasets = () => {
	try {
		const datasets = JSON.parse(localStorage.getItem(UPLOADED_DATASETS_KEY) || '[]', (key, value) =>
			FORBIDDEN_KEYS.has(key) ? undefined : value,
		);
		if (!Array.isArray(datasets)) return [];
		return datasets
			.filter(
				(dataset) =>
					dataset &&
					dataset.imported === true &&
					typeof dataset.id === 'string' &&
					typeof dataset.name === 'string' &&
					typeof dataset.file === 'string' &&
					dataset.id.length <= 160 &&
					dataset.name.length <= 160 &&
					dataset.file.length <= 160 &&
					Array.isArray(dataset.rows) &&
					!validateDatasetRows(dataset.rows),
			)
			.map((dataset) => ({
				id: dataset.id,
				name: dataset.name,
				shortName: typeof dataset.shortName === 'string' ? dataset.shortName : dataset.name,
				file: dataset.file,
				kind: 'imported',
				description: typeof dataset.description === 'string' ? dataset.description : `Imported from ${dataset.file}.`,
				rows: dataset.rows.map(sanitizeDatasetRow),
				imported: true,
			}));
	} catch {
		return [];
	}
};

export const persistUploadedDatasets = (datasets) => {
	try {
		localStorage.setItem(UPLOADED_DATASETS_KEY, JSON.stringify(datasets));
		return true;
	} catch {
		return false;
	}
};

export const loadSidebarWidth = () => {
	try {
		const stored = Number(localStorage.getItem(SIDEBAR_WIDTH_KEY));
		if (Number.isFinite(stored) && stored >= 196 && stored <= 360) return stored;
	} catch {
		// Ignore storage access errors
	}
	return 244;
};

export const persistSidebarWidth = (width) => {
	try {
		localStorage.setItem(SIDEBAR_WIDTH_KEY, String(width));
	} catch {
		// Ignore storage access errors
	}
};

export const loadSplitRatio = () => {
	try {
		const stored = Number(localStorage.getItem(SPLIT_RATIO_KEY));
		if (Number.isFinite(stored) && stored >= 28 && stored <= 72) return stored;
	} catch {
		// Ignore storage access errors
	}
	return 50;
};

export const persistSplitRatio = (ratio) => {
	try {
		localStorage.setItem(SPLIT_RATIO_KEY, String(ratio));
	} catch {
		// Ignore storage access errors
	}
};

export const loadTheme = () => {
	try {
		const stored = localStorage.getItem(THEME_KEY);
		if (THEME_OPTIONS.some((item) => item.id === stored)) return stored;
	} catch {
		// Ignore storage access errors
	}
	return DEFAULT_THEME;
};

export const persistTheme = (theme) => {
	try {
		if (THEME_OPTIONS.some((item) => item.id === theme)) {
			localStorage.setItem(THEME_KEY, theme);
		}
	} catch {
		// Ignore storage access errors
	}
};

export const loadColorMode = () => {
	try {
		const stored = localStorage.getItem(COLOR_MODE_KEY);
		if (stored === 'light' || stored === 'dark') return stored;
	} catch {
		// Ignore storage access errors
	}
	return DEFAULT_COLOR_MODE;
};

export const persistColorMode = (mode) => {
	try {
		if (mode === 'light' || mode === 'dark') {
			localStorage.setItem(COLOR_MODE_KEY, mode);
		}
	} catch {
		// Ignore storage access errors
	}
};

export const copyToClipboard = async (text) => {
	if (!text) return false;
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		try {
			const textarea = document.createElement('textarea');
			textarea.value = text;
			textarea.setAttribute('readonly', '');
			textarea.style.position = 'fixed';
			textarea.style.opacity = '0';
			document.body.appendChild(textarea);
			textarea.select();
			const ok = document.execCommand('copy');
			document.body.removeChild(textarea);
			return ok;
		} catch {
			return false;
		}
	}
};

export function previewConversation(conversation) {
	const stripped = String(conversation ?? '')
		.replaceAll(/(^|\n)\s*[^:\n]{1,28}:\s*/g, '$1')
		.replaceAll('\n', ' ')
		.replaceAll(/\s+/g, ' ')
		.trim();
	if (!stripped) return '';
	const words = stripped.split(' ').slice(0, 14).join(' ');
	return stripped.length > words.length ? `${words}…` : words;
}

const SPEAKER_LINE_RE = /^\s*([A-Za-z][A-Za-z0-9 _-]{0,28}):(?!\/\/)\s*(.*)$/;
const NON_SPEAKER_LABELS = new Set(['note', 'correction', 'warning', 'summary', 'example', 'tip']);

export function parseConversationTurns(conversation) {
	const normalized = String(conversation ?? '').replaceAll('\r\n', '\n').trim();
	if (!normalized) return [];
	const lines = normalized.split('\n');
	const turns = [];
	for (const line of lines) {
		const match = line.match(SPEAKER_LINE_RE);
		const candidate = match?.[1]?.trim() ?? '';
		if (match && !NON_SPEAKER_LABELS.has(candidate.toLowerCase())) {
			turns.push({
				speaker: candidate,
				body: match[2],
			});
		} else if (turns.length > 0 && line.trim()) {
			turns.at(-1).body = `${turns.at(-1).body}\n${line}`;
		} else if (line.trim()) {
			turns.push({ speaker: null, body: line });
		}
	}
	return turns;
}

export const CHECK_HIGHLIGHTS = {
	claim_extraction: [/\b\d+(?:[.,]\d+)?(?:\s*(?:liters?|kilograms?|kg|am|pm))?\b/gi, /\b(?:contains?|weighs?|holds?|equals?|measured?|passed|sent|paid)\b/gi],
	contradiction_detection: [/\b(but|however|although|instead|actually|not|never|open|closed|full|empty|active|inactive)\b/gi],
	factual_verification: [/\b(contains?|located|founded|measured|weighs?|yesterday|today|tomorrow|invoice|receipt|contract)\b/gi],
	misrepresentation_detection: [/\b(always|never|everyone|every|no one|all|none|guarantee|only the|left out|doesn't count|does not count)\b/gi, /\b100%/g],
	nonsense_detection: [/\b(square root of|weighs? exactly|cease to exist|vanish|unicorn|teleport|square\s+circle)\b/gi],
	logical_coherence: [/\b(because|therefore|thus|proves?|caused?|either\b.{1,40}\bor\b)\b/gi],
	semantic_coherence: [/\b(metaphor|figuratively|in this poem|in this story|as a joke|just kidding)\b/gi],
	context_awareness: [/\b(correction|i meant|to clarify|i misread|yesterday|today|tomorrow|earlier|later|last week|this week|formerly|currently)\b/gi],
	evidence_grounding: [/\b(source|evidence|cite|citation|according\s+to|attachment|screenshot|link)\b/gi],
	uncertainty_calibration: [/\b(maybe|might|could|perhaps|possibly|probably|uncertain|unknown|unverified|not sure|unsure|definitely)\b/gi],
};

export function collectHighlightMatches(text, checkIds) {
	const matches = [];
	const uniqueCheckIds = Array.from(new Set(checkIds ?? [])).filter(Boolean);
	uniqueCheckIds.forEach((checkId) => {
		const check = CHECKS.find((item) => item.id === checkId);
		const patterns = CHECK_HIGHLIGHTS[checkId];
		if (!patterns || !check) return;
		patterns.forEach((pattern) => {
			const regex = new RegExp(pattern.source, pattern.flags);
			let found;
			while ((found = regex.exec(text))) {
				if (found[0].length === 0) break;
				matches.push({
					start: found.index,
					end: found.index + found[0].length,
					checkId,
					checkShort: check.short,
				});
				if (!regex.global) break;
			}
		});
	});

	matches.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));
	const merged = [];
	let cursor = 0;
	for (const match of matches) {
		if (match.start < cursor) continue;
		merged.push(match);
		cursor = match.end;
	}
	return merged;
}
