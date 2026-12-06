import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(rootDir, '..');
const datasetsDir = path.resolve(repoRoot, 'src/app/evaluation/datasets');
const DATASET_VIRTUAL_PREFIX = 'virtual:veritas-dataset:';

function jsonlMetaPlugin() {
	return {
		name: 'veritas-jsonl-meta',
		load(id) {
			if (!id.endsWith('.jsonl?meta')) return null;
			const filePath = id.slice(0, -'?meta'.length);
			const source = fs.readFileSync(filePath, 'utf8');
			const lines = source.trim().split(/\r?\n/).filter(Boolean);
			const categoryCounts = {};
			let noFindingCount = 0;
			for (const line of lines) {
				const row = JSON.parse(line);
				const cats = Array.isArray(row.expected_categories) ? row.expected_categories : [];
				if (cats.length === 0) {
					noFindingCount += 1;
				} else {
					for (const categoryId of cats) {
						categoryCounts[categoryId] = (categoryCounts[categoryId] ?? 0) + 1;
					}
				}
			}
			const meta = {
				rowCount: lines.length,
				noFindingCount,
				categoryCounts,
			};
			return `export default ${JSON.stringify(meta)};`;
		},
	};
}

/**
 * Lazy dataset raw imports as virtual modules.
 * Avoids Vite /@fs URLs, which break when the absolute path contains "@"
 * (this repo lives under Documents/@/...).
 */
function datasetLazyPlugin() {
	return {
		name: 'veritas-dataset-lazy',
		resolveId(id) {
			if (id.startsWith(DATASET_VIRTUAL_PREFIX)) return `\0${id}`;
			return null;
		},
		load(id) {
			if (!id.startsWith(`\0${DATASET_VIRTUAL_PREFIX}`)) return null;
			const fileName = id.slice(`\0${DATASET_VIRTUAL_PREFIX}`.length);
			if (!fileName || fileName !== path.basename(fileName) || !fileName.endsWith('.jsonl')) {
				return null;
			}
			const fullPath = path.join(datasetsDir, fileName);
			const source = fs.readFileSync(fullPath, 'utf8');
			return `export default ${JSON.stringify(source)};`;
		},
	};
}

export default defineConfig(({ command }) => {
	// GitHub Pages serves under /veritasAgt-ai/; Vercel and local serve use /.
	const base =
		process.env.VITE_BASE ||
		(process.env.VERCEL ? '/' : command === 'serve' ? '/' : '/veritasAgt-ai/');

	return {
		base,
		plugins: [jsonlMetaPlugin(), datasetLazyPlugin(), preact(), tailwindcss()],
		server: {
			fs: {
				allow: [repoRoot],
			},
		},
		build: {
			rollupOptions: {
				output: {
					manualChunks(id) {
						if (id.includes('node_modules')) return 'vendor';
						return undefined;
					},
				},
			},
		},
	};
});
