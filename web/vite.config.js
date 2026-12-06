import fs from 'node:fs';
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';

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
					for (const id of cats) {
						categoryCounts[id] = (categoryCounts[id] ?? 0) + 1;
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

export default defineConfig(({ command }) => ({
	base: command === 'serve' ? '/' : '/veritasAgt-ai/',
	plugins: [jsonlMetaPlugin(), preact(), tailwindcss()],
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
}));
