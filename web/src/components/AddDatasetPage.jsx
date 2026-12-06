import { useRef, useState } from 'preact/hooks';
import { ArrowRight, Database, Download, FileText, Trash2, Upload } from 'lucide-react';
import { CHECKS } from '../data.js';
import { DatasetKindBadge, InfoTooltip } from './Primitives.jsx';

const SAMPLE_JSONL = [
	JSON.stringify({
		id: 'sample-001',
		conversation: 'Speaker A: The hero banner weighs 40 kilobytes.\nSpeaker B: The hero banner weighs 12 kilobytes.',
		expected_categories: ['claim_extraction', 'contradiction_detection', 'factual_verification', 'evidence_grounding'],
		notes: 'Direct web asset file size contradiction.',
	}),
	JSON.stringify({
		id: 'sample-002',
		conversation: 'Speaker A: I prefer the blue button hover state.',
		expected_categories: [],
		notes: 'Subjective UI style preference control.',
	}),
].join('\n');

export function AddDatasetPage({
	uploadedDatasets,
	importMessage,
	importError,
	onImportContents,
	onOpenDataset,
	onDeleteDataset,
}) {
	const fileInputRef = useRef(null);
	const [dragOver, setDragOver] = useState(false);
	const [mode, setMode] = useState('file');
	const [pastedName, setPastedName] = useState('custom-dataset');
	const [pastedText, setPastedText] = useState('');
	const [localError, setLocalError] = useState('');

	const handleFile = async (file) => {
		setLocalError('');
		if (!file) return;
		if (!file.name.toLowerCase().endsWith('.jsonl')) {
			setLocalError('Choose a .jsonl file.');
			return;
		}
		if (file.size > 2 * 1024 * 1024) {
			setLocalError('File must be smaller than 2 MB.');
			return;
		}
		try {
			const contents = await file.text();
			onImportContents({ fileName: file.name, contents });
		} catch {
			setLocalError('Could not read the selected file.');
		}
	};

	const handleDrop = (event) => {
		event.preventDefault();
		setDragOver(false);
		const file = event.dataTransfer?.files?.[0];
		void handleFile(file);
	};

	const handlePasteSubmit = (event) => {
		event.preventDefault();
		setLocalError('');
		if (!pastedText.trim()) {
			setLocalError('Paste at least one JSONL line.');
			return;
		}
		const cleanName = pastedName.trim().replace(/\.jsonl$/i, '') || 'pasted-dataset';
		onImportContents({ fileName: `${cleanName}.jsonl`, contents: pastedText });
	};

	const downloadSample = () => {
		const blob = new Blob([`${SAMPLE_JSONL}\n`], { type: 'application/x-ndjson' });
		const url = URL.createObjectURL(blob);
		const anchor = document.createElement('a');
		anchor.href = url;
		anchor.download = 'veritas-sample.jsonl';
		anchor.click();
		URL.revokeObjectURL(url);
	};

	const feedback = localError || importMessage;
	const isError = Boolean(localError) || importError;

	return (
		<div className="space-y-6">
			<section className="flex h-8 min-w-0 flex-nowrap items-center justify-between gap-3">
				<div className="flex h-8 min-w-0 items-center gap-2">
					<h1 className="-my-0.5 truncate py-0.5 text-2xl font-bold leading-[1.2] tracking-tight sm:text-[26px]">
						Add dataset
					</h1>
					<InfoTooltip text="Import a JSONL file or paste JSON lines to browse conversations and expected checks locally in your browser." />
				</div>
				<button
					type="button"
					onClick={downloadSample}
					className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg pl-2 pr-0 text-[15px] font-medium text-control-ink transition hover:opacity-70"
				>
					<Download size={18} />
					Sample .jsonl
				</button>
			</section>

			<div className="rounded-2xl bg-surface p-3">
				<div className="mb-3 flex flex-wrap items-center justify-between gap-3">
					<div className="flex items-center gap-1.5">
						<button
							type="button"
							aria-pressed={mode === 'file'}
							onClick={() => {
								setMode('file');
								setLocalError('');
							}}
							className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-sm font-medium transition ${
								mode === 'file' ? 'bg-control-active text-control-active-ink' : 'text-control-muted hover:text-control-active-ink'
							}`}
						>
							<Upload size={16} />
							Upload file
						</button>
						<button
							type="button"
							aria-pressed={mode === 'paste'}
							onClick={() => {
								setMode('paste');
								setLocalError('');
							}}
							className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-sm font-medium transition ${
								mode === 'paste' ? 'bg-control-active text-control-active-ink' : 'text-control-muted hover:text-control-active-ink'
							}`}
						>
							<FileText size={16} />
							Paste JSONL
						</button>
					</div>
					<span className="text-sm text-ink/65">Max file size: 2 MB</span>
				</div>

				{mode === 'file' ? (
					<div
						onDragOver={(event) => {
							event.preventDefault();
							setDragOver(true);
						}}
						onDragLeave={() => setDragOver(false)}
						onDrop={handleDrop}
						className={`rounded-xl p-4 text-center transition ${
							dragOver ? 'bg-accent/[0.08]' : 'bg-card'
						}`}
					>
						<div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-ink">
							<Database size={20} />
						</div>
						<h2 className="mt-2.5 text-base font-bold leading-[1.2]">Drop a .jsonl file here or choose from disk</h2>
						<p className="mt-1 text-[15px] leading-relaxed text-ink/75">
							Each nonempty line must be a valid JSON object matching the schema below.
						</p>
						<input
							ref={fileInputRef}
							type="file"
							accept=".jsonl,application/jsonl,text/plain"
							className="hidden"
							onChange={(event) => {
								const file = event.target.files?.[0];
								event.target.value = '';
								void handleFile(file);
							}}
						/>
						<button
							type="button"
							onClick={() => fileInputRef.current?.click()}
							className="mt-3.5 inline-flex h-7 items-center gap-1 rounded-lg bg-btn-muted px-2.5 text-sm font-medium text-btn-muted-ink transition hover:bg-btn-muted-hover"
						>
							<Upload size={16} />
							Select JSONL file
						</button>
					</div>
				) : (
					<form onSubmit={handlePasteSubmit} className="space-y-3 rounded-xl bg-card p-3">
						<div>
							<label className="block text-sm font-bold text-ink" htmlFor="pasted-dataset-name">
								Dataset name
							</label>
							<input
								id="pasted-dataset-name"
								value={pastedName}
								onInput={(event) => setPastedName(event.target.value)}
								placeholder="custom-dataset"
								className="mt-1 h-8 w-full max-w-xs rounded-lg bg-surface px-3 text-[15px] text-ink outline-none"
							/>
						</div>
						<div>
							<div className="flex items-center justify-between">
								<label className="block text-sm font-bold text-ink" htmlFor="pasted-jsonl">
									JSONL rows
								</label>
								<button
									type="button"
									onClick={() => setPastedText(SAMPLE_JSONL)}
									className="inline-flex h-7 items-center rounded-lg bg-control px-2 text-sm font-medium text-control-ink hover:bg-control-hover"
								>
									Insert sample
								</button>
							</div>
							<textarea
								id="pasted-jsonl"
								rows={5}
								value={pastedText}
								onInput={(event) => setPastedText(event.target.value)}
								placeholder='{"id":"example-001","conversation":"Speaker A: ...","expected_categories":["claim_extraction"]}'
								className="mt-1.5 block w-full rounded-lg bg-surface p-3 text-[15px] leading-relaxed text-ink outline-none placeholder:text-ink/45"
							/>
						</div>
						<button
							type="submit"
							className="inline-flex h-7 items-center gap-1 rounded-lg bg-btn-muted px-2.5 text-sm font-medium text-btn-muted-ink transition hover:bg-btn-muted-hover"
						>
							<Upload size={16} />
							Import JSONL
						</button>
					</form>
				)}

				{feedback && (
					<p
						role={isError ? 'alert' : 'status'}
						aria-live="polite"
						className={`mt-3 break-words rounded-xl px-3.5 py-2.5 text-[15px] leading-relaxed ${
							isError ? 'bg-danger-bg text-danger-ink' : 'bg-card text-ink'
						}`}
					>
						{feedback}
					</p>
				)}
			</div>

			{uploadedDatasets.length > 0 && (
				<section className="rounded-2xl bg-surface p-3">
					<div className="flex items-center justify-between gap-2">
						<h2 className="text-base font-bold leading-[1.2]">Imported in this browser</h2>
						<span className="text-sm font-medium text-ink/70">{uploadedDatasets.length}</span>
					</div>
					<div className="mt-2.5 overflow-hidden rounded-xl bg-card">
						{uploadedDatasets.map((dataset) => (
							<div
								key={dataset.id}
								className="flex flex-wrap items-center justify-between gap-3 border-b border-divider px-2.5 py-2 last:border-b-0"
							>
								<div className="min-w-0">
									<div className="flex items-center gap-2">
										<span className="truncate text-[15px] font-bold text-ink">{dataset.name}</span>
										<DatasetKindBadge kind="imported" />
									</div>
									<div className="mt-0.5 text-sm text-ink/65">
										{dataset.file} · {dataset.rows.length} rows
									</div>
								</div>
								<div className="flex items-center gap-1.5">
									<button
										type="button"
										onClick={() => onOpenDataset(dataset.id)}
										className="inline-flex h-7 items-center gap-1 rounded-lg bg-control px-2 text-sm font-medium text-control-ink transition hover:bg-control-hover"
									>
										Open
										<ArrowRight size={16} />
									</button>
									<button
										type="button"
										onClick={() => onDeleteDataset(dataset.id)}
										aria-label={`Delete ${dataset.name}`}
										className="inline-flex h-7 items-center gap-1 rounded-lg bg-control px-2 text-sm font-medium text-danger-ink transition hover:bg-danger-bg"
									>
										<Trash2 size={16} />
										Delete
									</button>
								</div>
							</div>
						))}
					</div>
				</section>
			)}

			<div className="space-y-3 rounded-2xl bg-surface p-3.5">
				<div className="space-y-1.5">
					<h2 className="text-base font-bold leading-[1.2]">Required JSONL structure</h2>
					<p className="text-[15px] leading-relaxed text-ink/80">
						Each line needs a unique nonempty <code className="rounded bg-card px-1.5 py-0.5">id</code>, a nonempty{' '}
						<code className="rounded bg-card px-1.5 py-0.5">conversation</code>, and an{' '}
						<code className="rounded bg-card px-1.5 py-0.5">expected_categories</code> array of known check IDs. Optional{' '}
						<code className="rounded bg-card px-1.5 py-0.5">notes</code> must be text.
					</p>
				</div>
				<pre className="overflow-x-auto rounded-xl bg-card p-3 text-sm leading-relaxed text-ink scrollbar-thin">
					{`{"id":"example-001","conversation":"Speaker A: A conversation to review.","expected_categories":["claim_extraction"],"notes":"Optional context"}`}
				</pre>
			</div>

			<div className="space-y-3 rounded-2xl bg-surface p-3.5">
				<h2 className="text-base font-bold leading-[1.2]">Valid check IDs</h2>
				<div className="flex flex-wrap gap-2">
					{CHECKS.map((check) => (
						<span key={check.id} className="rounded-md bg-card px-2.5 py-1 text-sm font-medium text-ink/85">
							{check.id}
						</span>
					))}
				</div>
			</div>
		</div>
	);
}
