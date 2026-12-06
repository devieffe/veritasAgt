import { toChildArray } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ChevronDown, Info, X } from 'lucide-react';
import { DATASET_KINDS } from '../data.js';
import { collectHighlightMatches, parseConversationTurns } from '../helpers.js';

export function Tag({ children, muted = false, active = false }) {
	let classes = 'bg-ink/[0.07] text-ink';
	if (active) {
		classes = 'bg-control-active text-control-active-ink font-semibold';
	} else if (muted) {
		classes = 'bg-control text-control-muted';
	}
	return (
		<span className={`inline-flex items-center rounded-md px-2 py-0.5 text-sm font-medium leading-4 ${classes}`}>
			{children}
		</span>
	);
}

export function LoadingDots() {
	return (
		<div role="status" aria-label="Loading" className="flex h-full w-full flex-1 items-center justify-center">
			<span className="inline-flex select-none items-center gap-1 text-sm leading-none text-ink" aria-hidden="true">
				<span className="animate-[dot-pulse_1s_ease-in-out_infinite]">.</span>
				<span className="animate-[dot-pulse_1s_ease-in-out_.18s_infinite]">.</span>
				<span className="animate-[dot-pulse_1s_ease-in-out_.36s_infinite]">.</span>
			</span>
		</div>
	);
}

export function DatasetKindBadge({ kind }) {
	const label = DATASET_KINDS[kind] ?? DATASET_KINDS.reference;
	const accent =
		kind === 'reference'
			? 'bg-accent/10 text-accent-ink'
			: 'bg-control text-control-ink';
	return (
		<span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-md px-2.5 py-0.5 text-sm font-medium ${accent}`}>
			{label}
		</span>
	);
}

export function InfoTooltip({ text }) {
	const [open, setOpen] = useState(false);
	if (!text) return null;

	return (
		<span
			className="relative inline-flex items-center align-middle"
			onMouseEnter={() => setOpen(true)}
			onMouseLeave={() => setOpen(false)}
		>
			<button
				type="button"
				aria-label={text}
				aria-expanded={open}
				onClick={() => setOpen((value) => !value)}
				onFocus={() => setOpen(true)}
				onBlur={() => setOpen(false)}
				onKeyDown={(event) => {
					if (event.key === 'Escape') setOpen(false);
				}}
				className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-control text-control-muted transition hover:bg-control-hover hover:text-control-active-ink"
			>
				<Info size={18} aria-hidden="true" />
			</button>
			{open && (
				<span
					role="tooltip"
					className="absolute top-full left-0 z-40 mt-1.5 w-72 rounded-xl bg-card p-2.5 text-sm font-normal leading-relaxed text-ink shadow-lg ring-1 ring-ring-soft sm:w-80"
				>
					{text}
				</span>
			)}
		</span>
	);
}

export function Select({
	value,
	onChange,
	children,
	className = '',
	size = 'md',
	fullWidth = false,
	surface = 'grey',
	...props
}) {
	const sizeClass =
		size === 'sm'
			? 'h-7 text-sm pl-2 pr-6'
			: size === 'topbar'
				? 'h-8 text-sm pl-2.5 pr-7'
				: 'h-8 text-[15px] pl-2.5 pr-7';
	const iconRight = size === 'sm' ? 'right-1.5' : 'right-2';
	const surfaceClass =
		surface === 'white' ? 'bg-card hover:bg-control-hover/70' : 'bg-control hover:bg-control-hover/80';
	const gridClass = fullWidth
		? 'grid w-full min-w-0 flex-1 grid-cols-[minmax(0,1fr)]'
		: 'inline-grid min-w-0 max-w-full shrink grid-cols-[minmax(0,max-content)]';
	const selectedOption = toChildArray(children).find(
		(child) => child && typeof child === 'object' && 'props' in child && String(child.props.value) === String(value),
	);
	const selectedLabel = selectedOption?.props?.children ?? '';

	return (
		<div className={`relative items-center ${gridClass} ${className}`}>
			<span
				aria-hidden="true"
				className={`pointer-events-none invisible col-start-1 row-start-1 block min-w-0 overflow-hidden text-ellipsis whitespace-nowrap font-medium leading-7 ${sizeClass}`}
			>
				{selectedLabel}
			</span>
			<select
				value={value}
				onChange={onChange}
				className={`col-start-1 row-start-1 w-full min-w-0 appearance-none truncate rounded-lg font-medium text-control-ink outline-none transition ${surfaceClass} ${sizeClass}`}
				{...props}
			>
				{children}
			</select>
			<ChevronDown
				size={16}
				aria-hidden="true"
				className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-control-muted ${iconRight}`}
			/>
		</div>
	);
}

export function Modal({ title, onClose, children, depth = 0, active = true, closing = false, headerActions = null }) {
	const panelRef = useRef(null);
	const previousFocusRef = useRef(null);

	useEffect(() => {
		if (active && !closing) {
			if (!previousFocusRef.current && typeof document !== 'undefined') {
				previousFocusRef.current = document.activeElement;
			}
			panelRef.current?.focus({ preventScroll: true });
		}
	}, [active, closing]);

	useEffect(() => () => {
		const target = previousFocusRef.current;
		if (target && typeof target.focus === 'function') {
			target.focus({ preventScroll: true });
		}
	}, []);

	return (
		<div
			role="dialog"
			aria-modal="true"
			aria-label={title}
			style={{ zIndex: 50 + depth, '--depth': depth }}
			className={`fixed inset-0 ${!active || closing ? 'pointer-events-none' : ''}`}
		>
			{active && (
				<button
					type="button"
					aria-label="Close modal backdrop"
					className={`veritas-backdrop absolute inset-0 border-0 bg-backdrop outline-none focus:outline-none focus-visible:outline-none ${
						closing ? 'animate-[backdrop-out_.22s_ease-in_forwards]' : 'animate-[page-fade_.22s_ease-out]'
					}`}
					onClick={onClose}
				/>
			)}
			<div
				ref={panelRef}
				tabIndex={-1}
				className={`absolute inset-y-0 right-0 left-[calc(12px+var(--depth)*24px)] flex flex-col overflow-hidden border-0 bg-page shadow-none ring-0 outline-none focus:outline-none focus-visible:outline-none sm:left-[calc(56px+var(--depth)*48px)] lg:left-[calc(104px+var(--depth)*72px)] lg:shadow-2xl ${
					closing ? 'animate-[paper-out_.22s_ease-in_forwards]' : 'animate-[paper-in_.26s_var(--ui-ease-out)]'
				}`}
			>
				<div className="flex h-[60px] shrink-0 items-center justify-between gap-3 bg-page px-4 py-3 sm:px-5">
					<div className="-my-0.5 truncate py-0.5 text-lg font-bold leading-[1.25] text-ink">{title}</div>
					<div className="flex shrink-0 items-center gap-1.5">
						{headerActions}
						<button
							type="button"
							onClick={onClose}
							aria-label="Close"
							title="Close (Esc)"
							className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-control text-control-ink transition hover:bg-control-hover"
						>
							<X size={18} />
						</button>
					</div>
				</div>
				<div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-auto px-4 pt-2 pb-6 sm:px-5 sm:pb-5 scrollbar-thin">{children}</div>
			</div>
		</div>
	);
}

export function HighlightedText({ text, checkIds, enabled = true }) {
	if (!enabled) return <>{text}</>;
	const merged = collectHighlightMatches(text, checkIds);
	if (merged.length === 0) return <>{text}</>;

	const nodes = [];
	let position = 0;
	merged.forEach((match, index) => {
		if (match.start > position) nodes.push(text.slice(position, match.start));
		nodes.push(
			<mark
				key={`${match.start}-${index}`}
				title={`Cue: ${match.checkShort}`}
				className="rounded bg-mark-bg px-1 py-0.5 text-mark-ink"
			>
				{text.slice(match.start, match.end)}
			</mark>,
		);
		position = match.end;
	});
	if (position < text.length) nodes.push(text.slice(position));

	return <>{nodes}</>;
}

export function ConversationTurns({ conversation, checkIds, highlightsEnabled = true, mode = 'raw' }) {
	if (mode === 'raw') {
		return (
			<p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
				<HighlightedText text={conversation} checkIds={checkIds} enabled={highlightsEnabled} />
			</p>
		);
	}

	const turns = parseConversationTurns(conversation);
	if (turns.length === 0) {
		return <p className="text-sm text-ink/60">Empty conversation.</p>;
	}

	return (
		<div className="space-y-2.5">
			{turns.map((turn, index) => (
				<div
					key={`${index}-${turn.speaker ?? 'anon'}`}
					className="rounded-xl bg-surface px-2.5 py-2"
				>
					<p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
						{turn.speaker && (
							<span className="mr-1.5 inline-flex items-center rounded bg-card px-1.5 py-0.5 text-xs font-bold leading-none text-ink">
								{turn.speaker}
							</span>
						)}
						<HighlightedText text={turn.body} checkIds={checkIds} enabled={highlightsEnabled} />
					</p>
				</div>
			))}
		</div>
	);
}
