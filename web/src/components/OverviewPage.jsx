import { useState } from 'preact/hooks';
import { Database, Layers3 } from 'lucide-react';
import { CHECKS, categoryCount, datasetRowCount } from '../data.js';
import { InfoTooltip, Select } from './Primitives.jsx';

export function OverviewPage({ datasets, onOpenDataset, onOpenCheck }) {
	const [coverageDatasetId, setCoverageDatasetId] = useState('all');
	const totalRows = datasets.reduce((sum, dataset) => sum + datasetRowCount(dataset), 0);
	const maxDatasetRows = Math.max(1, ...datasets.map((item) => datasetRowCount(item)));

	const scopedDatasets =
		coverageDatasetId === 'all'
			? datasets
			: datasets.filter((dataset) => dataset.id === coverageDatasetId);

	const coverage = CHECKS.map((check) => ({
		...check,
		count: scopedDatasets.reduce((sum, dataset) => sum + categoryCount(dataset, check.id), 0),
	}));
	const maxCoverage = Math.max(1, ...coverage.map((check) => check.count));

	return (
		<div className="space-y-8">
			<section className="flex h-8 min-w-0 flex-nowrap items-center justify-between gap-3">
				<div className="flex h-8 min-w-0 shrink-0 items-center gap-2">
					<h1 className="-my-0.5 truncate py-0.5 text-2xl font-bold leading-[1.2] tracking-tight sm:text-[26px]">
						Overview
					</h1>
					<InfoTooltip text="Explore conversation datasets, expected behavior labels, and focused tests. This offline explorer reviews coverage and examples; it does not run a model evaluation or certify labels as ground truth." />
				</div>

				<div className="flex h-8 min-w-0 max-w-full shrink flex-nowrap items-center rounded-xl bg-surface px-3 text-sm">
					<span className="min-w-0 truncate text-ink/80">
						<strong className="font-bold text-ink">{datasets.length}</strong> sets ·{' '}
						<strong className="font-bold text-ink">{totalRows.toLocaleString()}</strong> rows ·{' '}
						<strong className="font-bold text-ink">{CHECKS.length}</strong> behaviors
					</span>
				</div>
			</section>

			<section className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-14">
				<div>
					<div className="flex h-7 items-center justify-between gap-3">
						<h2 className="shrink-0 text-base font-bold leading-[1.25]">Datasets</h2>
						<div className="flex h-7 shrink-0 items-center">
							<Database size={16} className="text-ink/70" />
						</div>
					</div>
					<div className="mt-4.5 space-y-2">
						{datasets.map((dataset) => {
							const count = datasetRowCount(dataset);
							const width = Math.max(3, (count / maxDatasetRows) * 100);
							return (
								<button
									type="button"
									key={dataset.id}
									onClick={() => onOpenDataset(dataset.id)}
									className="veritas-overview-row veritas-overview-dataset-row -mx-2.5 grid w-[calc(100%+1.25rem)] grid-cols-[minmax(130px,180px)_1fr_48px] items-center gap-3 rounded-lg px-2.5 py-1.5 text-left text-[15px] hover:bg-surface"
								>
									<span className="truncate font-medium text-ink">{dataset.shortName}</span>
									<div className="veritas-bar-track h-2 overflow-hidden rounded-full bg-track">
										<div className="veritas-bar-fill veritas-bar-dataset h-full rounded-full bg-accent" style={{ width: `${width}%` }} />
									</div>
									<span className="text-right text-sm font-medium text-ink">{count}</span>
								</button>
							);
						})}
					</div>
				</div>

				<div>
					<div className="flex h-7 min-w-0 flex-nowrap items-center justify-between gap-2.5">
						<h2 className="shrink-0 text-base font-bold leading-[1.25]">Label coverage</h2>
						<div className="flex h-7 min-w-0 shrink items-center gap-2">
							<Select
								size="sm"
								aria-label="Filter coverage by dataset"
								value={coverageDatasetId}
								onChange={(event) => setCoverageDatasetId(event.target.value)}
								className="min-w-0"
							>
								<option value="all">All datasets ({datasets.length})</option>
								{datasets.map((dataset) => (
									<option key={dataset.id} value={dataset.id}>
										{dataset.shortName} ({datasetRowCount(dataset)})
									</option>
								))}
							</Select>
							<Layers3 size={16} className="hidden text-ink/70 sm:block" />
						</div>
					</div>
					<div className="mt-4.5 space-y-2">
						{coverage.map((check) => (
							<button
								type="button"
								key={check.id}
								onClick={() => onOpenCheck(check.id, coverageDatasetId === 'all' ? undefined : coverageDatasetId)}
								className="veritas-overview-row veritas-overview-coverage-row -mx-2.5 grid w-[calc(100%+1.25rem)] grid-cols-[minmax(130px,180px)_1fr_48px] items-center gap-3 rounded-lg px-2.5 py-1.5 text-left text-[15px] hover:bg-surface"
							>
								<span className="truncate font-medium text-ink">{check.short}</span>
								<div className="veritas-bar-track h-2 overflow-hidden rounded-full bg-track">
									<div
										className="veritas-bar-fill veritas-bar-coverage h-full rounded-full bg-ink"
										style={{ width: `${check.count ? Math.max(3, (check.count / maxCoverage) * 100) : 0}%` }}
									/>
								</div>
								<span className="text-right text-sm font-medium text-ink">{check.count}</span>
							</button>
						))}
					</div>
				</div>
			</section>
		</div>
	);
}
