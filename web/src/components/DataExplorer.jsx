import { useEffect, useRef, useState } from 'preact/hooks';
import { ArrowRight, ArrowUpRight, Database, Search, Trash2, Upload, X } from 'lucide-react';
import { CHECKS, categoryCount, datasetRowCount, noFindingCount } from '../data.js';
import { loadSplitRatio, persistSplitRatio, previewConversation } from '../helpers.js';
import { CaseDetail } from './CaseDetail.jsx';
import { DatasetKindBadge, InfoTooltip, LoadingDots, Select, Tag } from './Primitives.jsx';

export function DatasetsPage({ datasets, onOpenDataset, onAddDataset, onDeleteDataset }) {
	const [confirmDeleteId, setConfirmDeleteId] = useState('');

	return (
		<div className="space-y-6">
			<section className="flex h-8 min-w-0 flex-nowrap items-center justify-between gap-3">
				<div className="flex h-8 min-w-0 items-center gap-2">
					<h1 className="-my-0.5 truncate py-0.5 text-2xl font-bold leading-[1.2] tracking-tight sm:text-[26px]">
						Datasets
					</h1>
					<InfoTooltip text="Browse the evaluation datasets in this workspace and open any collection to inspect conversations and expected labels." />
				</div>
				<button
					type="button"
					onClick={onAddDataset}
					className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg pl-2 pr-0 text-[15px] font-medium text-control-ink transition hover:opacity-70"
				>
					<Upload size={18} />
					Add dataset
				</button>
			</section>

			<section className="grid grid-cols-1 gap-5 md:grid-cols-2">
				{datasets.map((dataset) => {
					const total = datasetRowCount(dataset);
					const labeledRows = total - noFindingCount(dataset);
					const isConfirming = confirmDeleteId === dataset.id;
					return (
						<div
							key={dataset.id}
							className="veritas-surface-card flex flex-col justify-between rounded-2xl bg-surface p-3 hover:bg-surface-hover"
						>
							<div>
								<div className="min-w-0">
									<div className="flex flex-wrap items-center gap-2">
										<Database size={16} className="shrink-0 text-ink" />
										<button
											type="button"
											onClick={() => onOpenDataset(dataset.id)}
											className="text-left text-base font-bold leading-[1.2] text-ink hover:underline"
										>
											{dataset.name}
										</button>
										<DatasetKindBadge kind={dataset.imported ? 'imported' : dataset.kind} />
									</div>
									<div className="mt-0.5 truncate text-sm text-ink/60">{dataset.file}</div>
								</div>
								<p className="mt-2 text-[15px] leading-relaxed text-ink/80">{dataset.description}</p>
							</div>

							<div className="mt-3.5 flex min-w-0 items-center justify-between gap-3">
								<button
									type="button"
									onClick={() => onOpenDataset(dataset.id)}
									className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg bg-btn-muted px-2 text-sm font-bold text-btn-muted-ink transition hover:bg-btn-muted-hover"
								>
									Explore
									<ArrowRight size={17} />
								</button>

								<div className="flex min-w-0 items-center gap-2">
									<span className="min-w-0 truncate text-sm text-ink/65">
										{total} rows · {labeledRows} labeled · {total - labeledRows} empty
									</span>
									{dataset.imported && onDeleteDataset && (
										<button
											type="button"
											onClick={() => {
												if (isConfirming) {
													onDeleteDataset(dataset.id);
													setConfirmDeleteId('');
												} else {
													setConfirmDeleteId(dataset.id);
												}
											}}
											onBlur={() => setConfirmDeleteId('')}
											className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-sm font-medium transition ${
												isConfirming
													? 'bg-danger text-danger-fg'
													: 'bg-card text-danger-ink hover:bg-danger-bg'
											}`}
										>
											<Trash2 size={16} />
											{isConfirming ? 'Confirm' : 'Remove'}
										</button>
									)}
								</div>
							</div>
						</div>
					);
				})}
			</section>
		</div>
	);
}

export function DatasetPage({
	dataset,
	rows,
	loading = false,
	filteredRows,
	selectedRow,
	selectedIndex,
	categoryFilter,
	setCategoryFilter,
	query,
	setQuery,
	emptyOnly,
	setEmptyOnly,
	setSelectedId,
	activeHighlightChecks,
	onOpenConversation,
	onClearFilters,
}) {
	const searchInputRef = useRef(null);
	const rowRefs = useRef(new Map());
	const splitGridRef = useRef(null);
	const [splitRatio, setSplitRatio] = useState(loadSplitRatio);

	const resizeColumns = (event) => {
		if (event.buttons !== 1 || !splitGridRef.current) return;
		const rect = splitGridRef.current.getBoundingClientRect();
		if (rect.width <= 0) return;
		const rawPercent = ((event.clientX - rect.left) / rect.width) * 100;
		const nextRatio = Math.min(72, Math.max(28, Math.round(rawPercent * 10) / 10));
		setSplitRatio(nextRatio);
		persistSplitRatio(nextRatio);
	};

	const totalCount = datasetRowCount(dataset);
	const emptyCount = noFindingCount(dataset);
	const hasActiveFilters = Boolean(query.trim()) || categoryFilter !== 'all' || emptyOnly;

	useEffect(() => {
		const handleKeyDown = (event) => {
			const tag = event.target?.tagName;
			const isEditing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

			if (event.key === '/' && !isEditing && !event.metaKey && !event.ctrlKey) {
				event.preventDefault();
				searchInputRef.current?.focus();
				return;
			}
			if (isEditing || filteredRows.length === 0) return;

			if (event.key === 'ArrowDown' || event.key === 'j') {
				event.preventDefault();
				const next = filteredRows[Math.min(filteredRows.length - 1, Math.max(0, selectedIndex) + 1)];
				if (next) setSelectedId(next.id);
			} else if (event.key === 'ArrowUp' || event.key === 'k') {
				event.preventDefault();
				const prev = filteredRows[Math.max(0, (selectedIndex >= 0 ? selectedIndex : 0) - 1)];
				if (prev) setSelectedId(prev.id);
			}
		};

		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [filteredRows, selectedIndex, setSelectedId]);

	useEffect(() => {
		if (!selectedRow) return;
		const element = rowRefs.current.get(selectedRow.id);
		element?.scrollIntoView({ block: 'nearest' });
	}, [selectedRow?.id]);

	const selectPrev = () => {
		if (selectedIndex > 0) setSelectedId(filteredRows[selectedIndex - 1].id);
	};

	const selectNext = () => {
		if (selectedIndex >= 0 && selectedIndex < filteredRows.length - 1) {
			setSelectedId(filteredRows[selectedIndex + 1].id);
		}
	};

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-5">
			<header className="flex h-8 min-w-0 shrink-0 flex-nowrap items-center justify-between gap-3">
				<div className="flex h-8 min-w-0 items-center gap-2">
					<h1 className="-my-0.5 min-w-0 truncate py-0.5 text-2xl font-bold leading-[1.2] tracking-tight sm:text-[26px]">
						{dataset.name}
					</h1>
					<InfoTooltip text={dataset.description} />
					<DatasetKindBadge kind={dataset.imported ? 'imported' : dataset.kind} />
				</div>
				<div title={dataset.file} className="min-w-0 shrink truncate text-sm font-medium text-ink/65">
					{dataset.file}
				</div>
			</header>

			<div
				ref={splitGridRef}
				style={{ '--split-left': `${splitRatio}%` }}
				className="grid min-h-0 flex-1 grid-cols-1 items-stretch gap-5 lg:grid-cols-[minmax(280px,calc(var(--split-left)-10px))_20px_minmax(280px,1fr)] lg:gap-0"
			>
				{/* Column 1: Scrollable conversations list */}
				<section className="flex h-[460px] min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl bg-surface p-2.5 lg:h-full">
					<div className="shrink-0 pb-2">
						<div className="flex min-h-7 items-center justify-between gap-3">
							<div className="flex items-baseline gap-2">
								<h2 className="text-base font-bold leading-[1.25]">Conversations</h2>
								<span className="text-sm font-medium leading-[1.25] text-ink/65">
									{loading ? totalCount : `${filteredRows.length} / ${totalCount}`}
								</span>
							</div>
							{hasActiveFilters && (
								<button
									type="button"
									onClick={onClearFilters}
									className="inline-flex h-7 items-center rounded-lg bg-card px-2 text-sm font-medium text-control-ink transition hover:bg-control-hover"
								>
									Reset
								</button>
							)}
						</div>

						<div className="mt-2 flex h-8 items-center gap-2 rounded-lg bg-card px-2.5">
							<Search size={17} className="shrink-0 text-control-muted" />
							<input
								ref={searchInputRef}
								value={query}
								onInput={(event) => setQuery(event.target.value)}
								placeholder="Search conversations… (press /)"
								aria-label="Search conversations"
								className="h-full w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-ink/45"
							/>
							{query && (
								<button
									type="button"
									onClick={() => setQuery('')}
									aria-label="Clear search"
									className="inline-flex h-6 w-6 items-center justify-center rounded-md text-control-muted hover:bg-control hover:text-control-ink"
								>
									<X size={16} />
								</button>
							)}
						</div>

						<div className="mt-2 flex w-full min-w-0 flex-nowrap items-center gap-2">
							<Select
								size="sm"
								fullWidth
								surface="white"
								aria-label="Filter by expected check"
								value={categoryFilter}
								onChange={(event) => {
									setCategoryFilter(event.target.value);
									setEmptyOnly(false);
								}}
							>
								<option value="all">All checks ({totalCount})</option>
								{CHECKS.map((check) => {
									const count = categoryCount(dataset, check.id);
									return (
										<option key={check.id} value={check.id}>
											{check.short} ({count})
										</option>
									);
								})}
							</Select>
							<button
								type="button"
								aria-pressed={emptyOnly}
								onClick={() => {
									setEmptyOnly(!emptyOnly);
									setCategoryFilter('all');
								}}
								className={`inline-flex h-7 shrink-0 items-center rounded-lg px-2 text-sm font-medium transition ${
									emptyOnly
										? 'bg-control-active text-control-active-ink'
										: 'bg-card text-control-ink hover:bg-control-hover/80'
								}`}
							>
								No finding ({emptyCount})
							</button>
						</div>
					</div>

					<div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-xl bg-card scrollbar-thin">
						{loading ? (
							<LoadingDots />
						) : filteredRows.length > 0 ? (
							<div className="divide-y divide-divider">
								{filteredRows.map((row) => {
									const isSelected = selectedRow?.id === row.id;
									return (
										<div
											key={row.id}
											ref={(node) => {
												if (node) rowRefs.current.set(row.id, node);
												else rowRefs.current.delete(row.id);
											}}
											className={`flex items-center justify-between gap-2.5 px-3 py-2.5 transition ${
												isSelected
													? 'bg-ink/[0.07] shadow-[inset_3px_0_0_var(--ui-selected-bar)]'
													: 'hover:bg-card-hover'
											}`}
										>
											<button
												type="button"
												aria-pressed={isSelected}
												onClick={() => setSelectedId(row.id)}
												onDblClick={() => onOpenConversation(row)}
												className="min-w-0 flex-1 rounded-md text-left outline-none"
											>
												<div className="truncate text-sm font-medium text-ink/60">{row.id}</div>
												<div className="mt-0.5 truncate text-[15px] font-medium text-ink">
													{previewConversation(row.conversation)}
												</div>
												<div className="mt-1.5 flex flex-wrap items-center gap-1">
													{row.expected_categories.length ? (
														row.expected_categories.map((id) => {
															const check = CHECKS.find((item) => item.id === id);
															return (
																<Tag key={id} active={categoryFilter === id}>
																	{check?.short ?? id}
																</Tag>
															);
														})
													) : (
														<Tag muted>No finding</Tag>
													)}
												</div>
											</button>
											<button
												type="button"
												aria-label={`Open ${row.id}`}
												title="Open conversation"
												onClick={() => {
													setSelectedId(row.id);
													onOpenConversation(row);
												}}
												className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink transition hover:opacity-75"
											>
												<ArrowUpRight size={19} />
											</button>
										</div>
									);
								})}
							</div>
						) : (
							<div className="flex h-full flex-col items-center justify-center px-4 py-10 text-center">
								<p className="text-[15px] font-medium text-ink">No conversations match those filters.</p>
								{hasActiveFilters && (
									<button
										type="button"
										onClick={onClearFilters}
										className="mt-2.5 inline-flex h-7 items-center rounded-lg bg-control px-2 text-sm font-medium text-control-ink transition hover:bg-control-hover"
									>
										Reset filters
									</button>
								)}
							</div>
						)}
					</div>
				</section>

				{/* Column resizer */}
				<div
					role="separator"
					tabIndex={0}
					aria-label="Resize columns (double-click to reset)"
					aria-orientation="vertical"
					aria-valuemin={28}
					aria-valuemax={72}
					aria-valuenow={Math.round(splitRatio)}
					title="Drag to resize columns · double-click to reset"
					onDblClick={() => {
						setSplitRatio(50);
						persistSplitRatio(50);
					}}
					onKeyDown={(event) => {
						if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
							event.preventDefault();
							const next = Math.min(72, Math.max(28, splitRatio + (event.key === 'ArrowRight' ? 3 : -3)));
							setSplitRatio(next);
							persistSplitRatio(next);
						} else if (event.key === 'Home') {
							event.preventDefault();
							setSplitRatio(50);
							persistSplitRatio(50);
						}
					}}
					onPointerDown={(event) => {
						event.currentTarget.setPointerCapture(event.pointerId);
						resizeColumns(event);
					}}
					onPointerMove={resizeColumns}
					className="hidden h-full cursor-col-resize lg:block"
				/>

				{/* Column 2: Selected conversation */}
				<div className="min-h-[460px] min-w-0 lg:h-full lg:min-h-0">
					<CaseDetail
						row={selectedRow}
						loading={loading}
						highlightChecks={activeHighlightChecks}
						rowIndex={selectedIndex}
						totalRows={filteredRows.length}
						onPrev={selectPrev}
						onNext={selectNext}
						onExplore={() => onOpenConversation(selectedRow)}
						onSelectCheck={(id) => {
							setCategoryFilter(categoryFilter === id ? 'all' : id);
							setEmptyOnly(false);
						}}
					/>
				</div>
			</div>
		</div>
	);
}
