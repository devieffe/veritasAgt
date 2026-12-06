import { useEffect, useState } from 'preact/hooks';
import { Check, ChevronLeft, ChevronRight, Copy, Expand, Sparkles } from 'lucide-react';
import { CHECKS } from '../data.js';
import { copyToClipboard } from '../helpers.js';
import { ConversationTurns, LoadingDots, Tag } from './Primitives.jsx';

export function CaseDetail({
	row,
	loading = false,
	highlightChecks = [],
	rowIndex = -1,
	totalRows = 0,
	onPrev,
	onNext,
	onExplore,
	onSelectCheck,
	variant = 'pane',
}) {
	const [viewMode, setViewMode] = useState('turns');
	const [highlightsEnabled, setHighlightsEnabled] = useState(true);
	const [focusedCheckId, setFocusedCheckId] = useState('');
	const [copiedText, setCopiedText] = useState(false);
	const [copiedId, setCopiedId] = useState(false);

	useEffect(() => {
		setCopiedText(false);
		setCopiedId(false);
		setFocusedCheckId('');
	}, [row?.id]);

	if (loading) {
		return (
			<div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-2xl bg-surface p-5">
				<LoadingDots />
			</div>
		);
	}

	if (!row) {
		return (
			<div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-2xl bg-surface p-5 text-center">
				<p className="text-base font-bold text-ink">No conversation selected</p>
				<p className="mt-1 text-[15px] leading-relaxed text-ink/70">Adjust your search or filters, or pick a row from the list.</p>
			</div>
		);
	}

	const isModal = variant === 'modal';
	const hasAnnotations =
		(Array.isArray(row.expected_claims) && row.expected_claims.length > 0) ||
		(Array.isArray(row.expected_findings) && row.expected_findings.length > 0);
	const baseCheckIds = highlightChecks.length ? highlightChecks : row.expected_categories;
	const activeCheckIds = focusedCheckId ? [focusedCheckId] : baseCheckIds;
	const focusedCheck = focusedCheckId ? CHECKS.find((item) => item.id === focusedCheckId) : null;
	const hasPrev = Boolean(onPrev) && rowIndex > 0;
	const hasNext = Boolean(onNext) && rowIndex >= 0 && rowIndex < totalRows - 1;

	const handleCopyText = async () => {
		if (await copyToClipboard(row.conversation)) {
			setCopiedText(true);
			window.setTimeout(() => setCopiedText(false), 1600);
		}
	};

	const handleCopyId = async () => {
		if (await copyToClipboard(row.id)) {
			setCopiedId(true);
			window.setTimeout(() => setCopiedId(false), 1600);
		}
	};

	const handleCheckClick = (id) => {
		if (isModal) {
			setFocusedCheckId((current) => (current === id ? '' : id));
		} else if (onSelectCheck) {
			onSelectCheck(id);
		} else {
			setFocusedCheckId((current) => (current === id ? '' : id));
		}
	};

	const conversationCard = (
		<div
			className={
				isModal
					? 'flex min-h-0 flex-col overflow-hidden rounded-xl bg-card p-2.5'
					: 'flex min-h-[150px] flex-1 flex-col overflow-hidden rounded-xl bg-card p-2.5'
			}
		>
			<div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2">
				<div className="flex items-center gap-1">
					<button
						type="button"
						aria-pressed={viewMode === 'raw'}
						onClick={() => setViewMode('raw')}
						className={`inline-flex h-7 items-center rounded-lg px-2 text-sm font-medium transition ${
							viewMode === 'raw'
								? 'bg-control-active text-control-active-ink'
								: 'text-control-muted hover:text-control-active-ink'
						}`}
					>
						Raw
					</button>
					<button
						type="button"
						aria-pressed={viewMode === 'turns'}
						onClick={() => setViewMode('turns')}
						className={`inline-flex h-7 items-center rounded-lg px-2 text-sm font-medium transition ${
							viewMode === 'turns'
								? 'bg-control-active text-control-active-ink'
								: 'text-control-muted hover:text-control-active-ink'
						}`}
					>
						Turns
					</button>
				</div>

				<div className="flex items-center gap-1">
					{baseCheckIds.length > 0 && (
						<button
							type="button"
							aria-pressed={highlightsEnabled}
							onClick={() => setHighlightsEnabled((value) => !value)}
							title="Toggle heuristic keyword cues"
							className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-sm font-medium transition ${
								highlightsEnabled
									? 'bg-control-active text-control-active-ink'
									: 'text-control-muted hover:text-control-active-ink'
							}`}
						>
							<span className="relative inline-flex shrink-0 items-center justify-center">
								<Sparkles size={16} />
								{!highlightsEnabled && (
									<svg
										viewBox="0 0 24 24"
										width={16}
										height={16}
										aria-hidden="true"
										className="pointer-events-none absolute inset-0"
										fill="none"
										strokeLinecap="round"
									>
										<line x1="3" y1="3" x2="21" y2="21" stroke="var(--ui-card)" strokeWidth="4.4" />
										<line x1="3" y1="3" x2="21" y2="21" stroke="currentColor" strokeWidth="2.1" />
									</svg>
								)}
							</span>
							Cues
						</button>
					)}
					<button
						type="button"
						onClick={handleCopyText}
						aria-label="Copy conversation text"
						title={copiedText ? 'Copied text' : 'Copy conversation text'}
						className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-control-ink transition hover:opacity-70"
					>
						{copiedText ? <Check size={17} /> : <Copy size={17} />}
					</button>
				</div>
			</div>

			<div
				className={
					isModal
						? 'min-h-0 overflow-y-auto pr-1 scrollbar-thin'
						: 'min-h-0 flex-1 overflow-y-auto pr-1 scrollbar-thin'
				}
			>
				<ConversationTurns
					conversation={row.conversation}
					checkIds={activeCheckIds}
					highlightsEnabled={highlightsEnabled}
					mode={viewMode}
				/>
			</div>
		</div>
	);

	const annotatedBlocks = (
		<>
			{Array.isArray(row.expected_claims) && row.expected_claims.length > 0 && (
				<div className="shrink-0 rounded-xl bg-card p-2.5">
					<div className="text-sm font-bold uppercase tracking-[.06em] text-ink/75">
						Annotated claims ({row.expected_claims.length})
					</div>
					<ul className="mt-2 space-y-1.5">
						{row.expected_claims.map(([start, end], index) => (
							<li
								key={`${start}-${end}-${index}`}
								className="flex items-start justify-between gap-3 rounded-lg bg-surface px-2.5 py-1.5 text-[15px] leading-relaxed text-ink"
							>
								<span>“{row.conversation.slice(start, end)}”</span>
								<span className="shrink-0 text-sm text-ink/60">
									[{start}:{end}]
								</span>
							</li>
						))}
					</ul>
				</div>
			)}

			{Array.isArray(row.expected_findings) && row.expected_findings.length > 0 && (
				<div className="shrink-0 rounded-xl bg-card p-2.5">
					<div className="text-sm font-bold uppercase tracking-[.06em] text-ink/75">
						Annotated findings ({row.expected_findings.length})
					</div>
					<ul className="mt-2 space-y-1.5">
						{row.expected_findings.map((finding, index) => {
							const check = CHECKS.find((item) => item.id === finding.category);
							return (
								<li key={`${finding.category}-${index}`} className="rounded-lg bg-surface p-2 text-[15px] leading-relaxed">
									<div className="font-bold text-ink">{check?.short ?? finding.category}</div>
									<div className="mt-1 text-ink/85">“{finding.text}”</div>
								</li>
							);
						})}
					</ul>
				</div>
			)}
		</>
	);

	const staticBottomBoxes = (
		<div className={`grid gap-3 ${isModal && row.notes ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
			<div className="rounded-xl bg-card p-2.5">
				<div className="flex items-center justify-between gap-2">
					<div className="text-sm font-bold uppercase tracking-[.06em] text-ink/75">
						Expected checks
					</div>
					<span className="text-sm font-medium text-ink/65">
						{row.expected_categories.length} {row.expected_categories.length === 1 ? 'label' : 'labels'}
					</span>
				</div>
				<div className="mt-2 flex flex-wrap gap-1.5">
					{row.expected_categories.length ? (
						row.expected_categories.map((id) => {
							const check = CHECKS.find((item) => item.id === id);
							const isActive = focusedCheckId === id;
							return (
								<button
									type="button"
									key={id}
									onClick={() => handleCheckClick(id)}
									className={`inline-flex h-7 items-center rounded-lg px-2 text-sm font-medium transition ${
										isActive
											? 'bg-control-active text-control-active-ink'
											: 'bg-control text-control-ink hover:bg-control-hover/80'
									}`}
								>
									{check?.short ?? id}
								</button>
							);
						})
					) : (
						<Tag muted>No finding expected</Tag>
					)}
				</div>
				{focusedCheck && (
					<div className="mt-2 rounded-lg bg-surface p-2 text-sm leading-relaxed text-ink/85">
						<span className="font-bold text-ink">{focusedCheck.name}:</span>{' '}
						{focusedCheck.description}
					</div>
				)}
			</div>

			{row.notes && (
				<div className="rounded-xl bg-card p-2.5">
					<div className="text-sm font-bold uppercase tracking-[.06em] text-ink/75">
						Note
					</div>
					<p className="mt-1 text-[15px] leading-relaxed text-ink/85">{row.notes}</p>
				</div>
			)}
		</div>
	);

	if (isModal) {
		return (
			<aside className="flex min-h-0 flex-col gap-3 overflow-hidden">
				<div
					className={
						hasAnnotations
							? 'flex min-h-0 flex-col gap-3 overflow-y-auto scrollbar-thin'
							: 'flex min-h-0 flex-col overflow-hidden'
					}
				>
					{conversationCard}
					{annotatedBlocks}
				</div>
				<div className="shrink-0">{staticBottomBoxes}</div>
			</aside>
		);
	}

	return (
		<aside className="flex h-full flex-col gap-3 overflow-hidden rounded-2xl bg-surface p-2.5">
			<div className="flex min-h-7 shrink-0 flex-wrap items-center justify-between gap-2">
					<div className="flex min-w-0 items-center gap-1.5">
						<span className="-my-0.5 truncate py-0.5 text-[15px] font-bold leading-[1.25] text-ink">
							{row.id}
						</span>
						<button
							type="button"
							onClick={handleCopyId}
							aria-label="Copy row ID"
							title={copiedId ? 'Copied ID' : 'Copy row ID'}
							className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink transition hover:opacity-75"
						>
							{copiedId ? <Check size={17} /> : <Copy size={17} />}
						</button>
						{rowIndex >= 0 && (
							<span className="text-sm font-medium leading-none text-ink/65">
								{rowIndex + 1} / {totalRows}
							</span>
						)}
					</div>
					<div className="flex items-center gap-1">
						{(onPrev || onNext) && (
							<>
								<button
									type="button"
									onClick={onPrev}
									disabled={!hasPrev}
									aria-label="Previous conversation"
									title="Previous conversation"
									className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink transition hover:opacity-75 disabled:cursor-not-allowed disabled:opacity-30"
								>
									<ChevronLeft size={19} />
								</button>
								<button
									type="button"
									onClick={onNext}
									disabled={!hasNext}
									aria-label="Next conversation"
									title="Next conversation"
									className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink transition hover:opacity-75 disabled:cursor-not-allowed disabled:opacity-30"
								>
									<ChevronRight size={19} />
								</button>
							</>
						)}
						{onExplore && (
							<button
								type="button"
								onClick={onExplore}
								aria-label="Expand conversation"
								title="Expand conversation"
								className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink transition hover:opacity-75"
							>
								<Expand size={17} />
							</button>
						)}
					</div>
			</div>

			<div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto scrollbar-thin">
				{conversationCard}
				{annotatedBlocks}
			</div>

			<div className="mt-auto shrink-0">{staticBottomBoxes}</div>
		</aside>
	);
}
