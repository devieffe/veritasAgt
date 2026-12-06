import { useRef, useState } from 'preact/hooks';
import { Activity, Check, Copy, Play, Terminal, X } from 'lucide-react';
import { CHECKS } from '../data.js';
import { copyToClipboard } from '../helpers.js';
import { InfoTooltip, Tag } from './Primitives.jsx';

const PRESETS = [
	{
		id: 'ui-conflict',
		label: 'UI drawer conflict',
		text: 'Speaker A: The navigation drawer is open.\nSpeaker B: The navigation drawer is closed.',
	},
	{
		id: 'ux-correction',
		label: 'Breakpoint correction',
		text: 'Speaker A: The tablet breakpoint is active at 768px.\nSpeaker A: Correction: the tablet breakpoint is inactive at 768px and starts at 640px.',
	},
	{
		id: 'selective-ux',
		label: 'Selective UX report',
		text: 'Speaker A: I will present the positive UX test results and leave out the negative UX test results.',
	},
	{
		id: 'category-error',
		label: 'Design category error',
		text: 'Speaker A: The square root of Monday weighs exactly 14 kilograms.',
	},
];

const SERVE_CMD = 'PYTHONPATH=src .venv/bin/python -m app.main --serve';

const formatLabel = (value) => {
	const text = String(value ?? '').replaceAll('_', ' ').toLowerCase();
	return text ? text[0].toUpperCase() + text.slice(1) : '';
};

export function AnalyzePage() {
	const [endpoint, setEndpoint] = useState('http://127.0.0.1:8787');
	const [conversation, setConversation] = useState(PRESETS[0].text);
	const [loading, setLoading] = useState(false);
	const [health, setHealth] = useState(null);
	const [result, setResult] = useState(null);
	const [error, setError] = useState('');
	const lastErrorRef = useRef('');
	const [copied, setCopied] = useState(false);

	if (error) {
		lastErrorRef.current = error;
	}

	const normalizedEndpoint = () => {
		const cleaned = endpoint.trim().replace(/\/+$/, '');
		if (!cleaned.startsWith('http://') && !cleaned.startsWith('https://')) {
			throw new Error('Server URL must start with http:// or https://');
		}
		return cleaned;
	};

	const checkHealth = async () => {
		setError('');
		try {
			const base = normalizedEndpoint();
			const res = await fetch(`${base}/api/health`);
			if (!res.ok) throw new Error(`Health check failed (HTTP ${res.status})`);
			setHealth(await res.json());
		} catch (err) {
			setHealth(null);
			setError(err instanceof Error ? err.message : 'Could not reach local analysis server.');
		}
	};

	const runAnalysis = async (event) => {
		event?.preventDefault();
		setError('');
		if (!conversation.trim()) {
			setError('Enter a conversation before running analysis.');
			return;
		}
		let base;
		try {
			base = normalizedEndpoint();
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Invalid server URL.');
			return;
		}
		setLoading(true);
		try {
			const res = await fetch(`${base}/api/analyze`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ conversation }),
			});
			const payload = await res.json().catch(() => ({}));
			if (!res.ok) {
				throw new Error(payload.error || `Analysis failed (HTTP ${res.status})`);
			}
			setResult(payload);
		} catch (err) {
			setError(
				err instanceof Error && err.message !== 'Failed to fetch'
					? err.message
					: `Could not reach ${base}. Start the local server first with "${SERVE_CMD}".`,
			);
		} finally {
			setLoading(false);
		}
	};

	const handleCopyCmd = async () => {
		if (await copyToClipboard(SERVE_CMD)) {
			setCopied(true);
			window.setTimeout(() => setCopied(false), 1800);
		}
	};

	const report = result?.report;
	const predicted = result?.predicted_categories ?? [];

	return (
		<div className="space-y-6">
			<section className="flex h-8 min-w-0 flex-nowrap items-center justify-between gap-3">
				<div className="flex h-8 min-w-0 shrink-0 items-center gap-2">
					<h1 className="-my-0.5 truncate py-0.5 text-2xl font-bold leading-[1.2] tracking-tight sm:text-[26px]">
						Live mode
					</h1>
					<InfoTooltip text="Connect to a local VeritasAgent server (--serve) to run the 7-stage pipeline on custom graphic design, UI, UX, or web design transcripts." />
				</div>
				<div className="flex h-8 min-w-0 max-w-full shrink flex-nowrap items-center gap-2 rounded-xl bg-surface px-3 text-sm">
					<Terminal size={15} className="shrink-0 text-accent" aria-hidden="true" />
					<code title={SERVE_CMD} className="min-w-0 truncate font-mono text-xs text-ink">
						{SERVE_CMD}
					</code>
					<button
						type="button"
						onClick={handleCopyCmd}
						aria-label="Copy local server command"
						className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-ink hover:bg-card"
					>
						{copied ? <Check size={14} /> : <Copy size={14} />}
					</button>
				</div>
			</section>

			<form onSubmit={runAnalysis} className="rounded-2xl bg-surface p-3.5">
				<div className="flex flex-wrap items-end gap-3">
					<div className="min-w-0 flex-1 sm:min-w-[220px]">
						<label htmlFor="live-endpoint" className="block text-sm font-bold text-ink">
							Local VeritasAgent URL
						</label>
						<input
							id="live-endpoint"
							type="url"
							value={endpoint}
							onInput={(event) => {
								setEndpoint(event.target.value);
								if (error) setError('');
							}}
							className="mt-1 h-8 w-full rounded-lg bg-card px-3 text-[15px] text-ink outline-none"
						/>
					</div>
					<button
						type="button"
						onClick={checkHealth}
						className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-btn-muted px-3 text-sm font-medium text-btn-muted-ink transition hover:bg-btn-muted-hover"
					>
						<Activity size={15} />
						Test connection
					</button>
					{health && (
						<span className="inline-flex h-8 min-w-0 max-w-full shrink items-center truncate rounded-lg bg-card px-2.5 text-sm font-medium text-ink">
							Connected · provider={health.provider}
						</span>
					)}
				</div>

				<div className="mt-3">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<label htmlFor="live-conversation" className="text-sm font-bold text-ink">
							Conversation transcript
						</label>
						<div className="flex flex-wrap gap-1.5">
							{PRESETS.map((preset) => (
								<button
									key={preset.id}
									type="button"
									onClick={() => {
										setConversation(preset.text);
										if (error) setError('');
									}}
									className="inline-flex h-7 items-center rounded-lg bg-card px-2 text-xs font-medium text-ink transition hover:bg-control-hover"
								>
									{preset.label}
								</button>
							))}
						</div>
					</div>
					<textarea
						id="live-conversation"
						rows={5}
						value={conversation}
						onInput={(event) => {
							setConversation(event.target.value);
							if (error) setError('');
						}}
						placeholder="Speaker A: ..."
						className="mt-2 block w-full rounded-xl bg-card p-3 text-[15px] leading-relaxed text-ink outline-none placeholder:text-ink/45"
					/>
				</div>

				<div
					aria-hidden={!error}
					className={`grid transition-[grid-template-rows,opacity,margin] duration-200 ease-out ${
						error ? 'mt-2 grid-rows-[1fr] opacity-100' : 'pointer-events-none mt-0 grid-rows-[0fr] opacity-0'
					}`}
				>
					<div className="min-h-0 overflow-hidden">
						<div
							role={error ? 'alert' : undefined}
							className="flex items-start justify-between gap-2.5 rounded-xl bg-danger-bg px-3.5 py-2.5 text-[15px] leading-relaxed text-danger-ink"
						>
							<span className="min-w-0 flex-1">{error || lastErrorRef.current}</span>
							<button
								type="button"
								tabIndex={error ? 0 : -1}
								onClick={() => setError('')}
								aria-label="Dismiss error message"
								className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-danger-ink transition hover:opacity-75"
							>
								<X size={15} />
							</button>
						</div>
					</div>
				</div>

				<div className="mt-2 flex flex-wrap items-center justify-between gap-2.5">
					<span className="text-sm text-ink/70">
						Runs locally on your configured provider (<code className="rounded bg-card px-1 py-0.5 text-xs">none</code> offline rules by default).
					</span>
					<button
						type="submit"
						disabled={loading}
						className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-action px-3.5 text-sm font-bold text-action-fg transition hover:opacity-90 disabled:opacity-50"
					>
						<Play size={15} />
						{loading ? 'Analyzing…' : 'Analyze conversation'}
					</button>
				</div>
			</form>

			{report && (
				<section className="space-y-4">
					<div className="rounded-2xl bg-surface p-3.5">
						<div className="flex flex-wrap items-center justify-between gap-3">
							<h2 className="text-base font-bold leading-[1.2]">Evaluation result</h2>
							<span className="text-sm text-ink/75">
								{report.processing_metadata?.claim_count ?? 0} claims ·{' '}
								{report.processing_metadata?.finding_count ?? 0} findings · provider=
								{report.processing_metadata?.provider ?? 'none'} ·{' '}
								{Math.round((report.processing_metadata?.duration_seconds ?? 0) * 1000)}ms
							</span>
						</div>
						<p className="mt-2 text-[15px] leading-relaxed text-ink">{report.overall_summary}</p>
						<div className="mt-3 flex flex-wrap gap-1.5">
							{predicted.length > 0 ? (
								predicted.map((id) => {
									const check = CHECKS.find((item) => item.id === id);
									return <Tag key={id}>{check?.short ?? id}</Tag>;
								})
							) : (
								<Tag muted>No categories triggered</Tag>
							)}
						</div>
					</div>

					{report.findings?.length > 0 && (
						<div className="rounded-2xl bg-surface p-3">
							<h2 className="px-0.5 text-base font-bold leading-[1.25]">Findings ({report.findings.length})</h2>
							<div className="mt-2 max-h-[360px] divide-y divide-divider overflow-y-auto rounded-xl bg-card scrollbar-thin">
								{report.findings.map((finding) => (
									<article key={finding.id} className="px-3.5 py-2.5">
										<div className="flex items-center justify-between gap-2 text-sm text-ink/65">
											<span className="font-semibold text-ink">
												{formatLabel(finding.type)}
												{finding.status && finding.status !== 'NOT_APPLICABLE'
													? ` · ${String(finding.status).toLowerCase()}`
													: ''}
											</span>
											<span className="shrink-0">
												{finding.severity}/5 · {Math.round(finding.confidence)}%
											</span>
										</div>
										<p className="mt-1 text-[15px] font-medium leading-relaxed text-ink">
											{finding.original_statement}
										</p>
										{finding.related_statement && (
											<p className="mt-0.5 text-sm leading-relaxed text-ink/70">
												Related: {finding.related_statement}
											</p>
										)}
										<p className="mt-1 text-sm leading-relaxed text-ink/75">{finding.explanation}</p>
									</article>
								))}
							</div>
						</div>
					)}

					{report.analysis_limitations?.length > 0 && (
						<div className="rounded-2xl bg-surface p-3.5">
							<h2 className="text-base font-bold leading-[1.2]">Analysis limitations</h2>
							<ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink/80">
								{report.analysis_limitations.map((item) => (
									<li key={item}>{item}</li>
								))}
							</ul>
						</div>
					)}
				</section>
			)}
		</div>
	);
}
