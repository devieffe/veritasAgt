import { ArrowRight, Check, Layers3 } from 'lucide-react';
import { ANALYSIS_STAGES, CHECKS, categoryCount, datasetRowCount } from '../data.js';
import { InfoTooltip, Select, Tag } from './Primitives.jsx';

export function ChecksView({ datasets, activeDataset, onChangeDataset, onFilter, onOpenCheck }) {
	return (
		<div className="space-y-8">
			<div className="flex h-8 min-w-0 flex-nowrap items-center justify-between gap-3">
				<div className="flex h-8 min-w-0 shrink-0 items-center gap-2">
					<h1 className="-my-0.5 truncate py-0.5 text-2xl font-bold leading-[1.2] tracking-tight sm:text-[26px]">Tests</h1>
					<InfoTooltip text="Focused evaluation behaviors and Python tests, paired with row counts from the selected dataset." />
				</div>

				<div className="flex min-w-0 shrink items-center gap-2">
					<span className="hidden shrink-0 text-sm font-medium text-ink/75 sm:inline">Dataset:</span>
					<Select
						size="sm"
						aria-label="Dataset for test row counts"
						value={activeDataset?.id ?? ''}
						onChange={(event) => onChangeDataset(event.target.value)}
						className="min-w-0"
					>
						{datasets.map((item) => (
							<option key={item.id} value={item.id}>
								{item.shortName} ({datasetRowCount(item)})
							</option>
						))}
					</Select>
				</div>
			</div>

			<div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
				{CHECKS.map((check, index) => {
					const count = categoryCount(activeDataset, check.id);
					return (
						<article
							key={check.id}
							className="veritas-surface-card flex flex-col justify-between rounded-2xl bg-surface p-3 hover:bg-surface-hover"
						>
							<div>
								<div className="flex items-center justify-between gap-3">
									<div className="flex min-w-0 items-center gap-2">
										<span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-card text-sm font-bold text-ink">
											{String(index + 1).padStart(2, '0')}
										</span>
										<h2 className="text-base font-bold leading-[1.2] text-ink">{check.name}</h2>
									</div>
									<div className="shrink-0 whitespace-nowrap">
										<Tag muted={count === 0}>{count} rows</Tag>
									</div>
								</div>

								<p className="mt-2.5 text-[15px] leading-relaxed text-ink/80">{check.description}</p>
							</div>

							<div className="mt-3.5 space-y-3">
								<div className="flex flex-wrap gap-1.5">
									{check.tests.map((test) => (
										<span
											key={test}
											className="rounded-md bg-card px-2 py-0.5 text-sm font-medium text-ink/85"
										>
											{test}
										</span>
									))}
								</div>

								<div className="flex items-center justify-between gap-2">
									<button
										type="button"
										onClick={() => onFilter(check.id, activeDataset?.id)}
										className="inline-flex h-7 items-center gap-1 rounded-lg bg-btn-muted px-2 text-sm font-medium text-btn-muted-ink transition hover:bg-btn-muted-hover"
									>
										Browse cases
										<ArrowRight size={17} />
									</button>
									<button
										type="button"
										onClick={() => onOpenCheck(check.id, activeDataset?.id)}
										className="inline-flex h-7 items-center rounded-lg bg-card px-2 text-sm font-medium text-control-ink transition hover:bg-control-hover"
									>
										Details
									</button>
								</div>
							</div>
						</article>
					);
				})}
			</div>

			<section className="rounded-2xl bg-surface p-3">
				<div className="flex items-center gap-2">
					<Layers3 size={16} className="text-ink" />
					<h2 className="text-base font-bold leading-[1.2]">Local analysis stages</h2>
				</div>
				<div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
					{ANALYSIS_STAGES.map((stage, index) => (
						<div key={stage} className="flex items-center gap-2 rounded-xl bg-card px-2.5 py-2">
							<span className="text-sm font-bold text-ink/55">0{index + 1}</span>
							<span className="text-[15px] font-medium text-ink">{stage}</span>
							<Check size={15} className="ml-auto shrink-0 text-ink/70" />
						</div>
					))}
				</div>
			</section>
		</div>
	);
}
