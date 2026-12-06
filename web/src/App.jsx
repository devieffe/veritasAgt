import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
	Activity,
	ArrowRight,
	ArrowUpRight,
	Check,
	ChevronLeft,
	ChevronRight,
	Copy,
	Database,
	FileCheck2,
	Info,
	Menu,
	Moon,
	Search,
	Sparkles,
	Sun,
	Terminal,
	Upload,
	X,
} from 'lucide-react';
import { AddDatasetPage } from './components/AddDatasetPage.jsx';
import { AnalyzePage } from './components/AnalyzePage.jsx';
import { CaseDetail } from './components/CaseDetail.jsx';
import { ChecksView } from './components/ChecksView.jsx';
import { DatasetPage, DatasetsPage } from './components/DataExplorer.jsx';
import { OverviewPage } from './components/OverviewPage.jsx';
import { LoadingDots, Modal, Select } from './components/Primitives.jsx';
import { CHECKS, DATASETS, categoryCount, datasetRowCount, ensureDatasetRows } from './data.js';
import {
	THEME_OPTIONS,
	appPath,
	checkFromUrl,
	copyToClipboard,
	currentRoute,
	datasetFromUrl,
	loadColorMode,
	loadSidebarWidth,
	loadTheme,
	loadUploadedDatasets,
	parseJsonlContents,
	persistColorMode,
	persistSidebarWidth,
	persistTheme,
	persistUploadedDatasets,
	sanitizeDatasetRow,
	validateDatasetRows,
} from './helpers.js';

const createModalId = () =>
	typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
		? crypto.randomUUID()
		: `modal-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

function NavItem({ icon: Icon, active, onClick, children }) {
	return (
		<button
			type="button"
			aria-current={active ? 'page' : undefined}
			onClick={onClick}
			className={`veritas-nav-item flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[15px] font-bold ${
				active ? 'bg-control-active text-control-active-ink' : 'text-ink hover:bg-control'
			}`}
		>
			<Icon size={18} strokeWidth={2} className="shrink-0" aria-hidden="true" />
			<span className="flex min-w-0 flex-1 items-center gap-2">{children}</span>
		</button>
	);
}

function SidebarDatasetsList({ datasets, activeDatasetId, activeView, testsDatasetId, onSelect }) {
	return (
		<div className="relative mt-3 flex min-h-0 flex-1 flex-col">
			<div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
				{datasets.map((item) => {
					const isSelected = activeDatasetId === item.id;
					const isContext = !isSelected && activeView === 'tests' && testsDatasetId === item.id;
					return (
						<button
							type="button"
							key={item.id}
							aria-current={isSelected ? 'true' : undefined}
							onClick={() => onSelect(item.id)}
							title={item.name}
							className={`veritas-dataset-item flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[15px] ${
								isSelected
									? 'bg-control font-bold text-ink'
									: 'font-medium text-ink/85 hover:bg-control/70 hover:text-ink'
							}`}
						>
							<span
								data-active={isSelected ? 'true' : undefined}
								className={`veritas-dataset-dot size-1.5 shrink-0 rounded-full ${
									isSelected ? 'bg-accent' : isContext ? 'bg-ink/60' : 'bg-ink/25'
								}`}
							/>
							<span className="min-w-0 flex-1 truncate">{item.shortName}</span>
							<span className="shrink-0 text-sm text-ink/65">{datasetRowCount(item)}</span>
						</button>
					);
				})}
			</div>
			<div
				aria-hidden="true"
				className="pointer-events-none absolute inset-x-0 bottom-0 h-2.5 bg-gradient-to-t from-page to-transparent"
			/>
		</div>
	);
}

function CheckModalContent({
	check,
	datasets,
	initialDatasetId,
	onRequestDatasetLoad,
	onOpenConversation,
	onFilterInExplorer,
}) {
	const [modalDatasetId, setModalDatasetId] = useState(initialDatasetId || datasets[0]?.id || '');
	const [modalQuery, setModalQuery] = useState('');
	const [visibleLimit, setVisibleLimit] = useState(40);

	useEffect(() => {
		if (modalDatasetId) onRequestDatasetLoad?.(modalDatasetId);
	}, [modalDatasetId, onRequestDatasetLoad]);

	const activeDataset = datasets.find((item) => item.id === modalDatasetId) ?? datasets[0];
	const allMatching = useMemo(() => {
		const rows = activeDataset?.rows ?? [];
		const byCategory = rows.filter((row) => row.expected_categories.includes(check.id));
		const needle = modalQuery.trim().toLowerCase();
		if (!needle) return byCategory;
		return byCategory.filter((row) =>
			`${row.id} ${row.conversation} ${row.notes ?? ''}`.toLowerCase().includes(needle),
		);
	}, [activeDataset, activeDataset?.loaded, check.id, modalQuery]);

	const visibleRows = allMatching.slice(0, visibleLimit);

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-3">
			<div className="shrink-0 rounded-2xl bg-surface p-3">
				<div className="flex flex-wrap items-start justify-between gap-4">
					<div className="min-w-0 flex-1">
						<div className="text-base font-bold leading-[1.2] text-ink">{check.name}</div>
						<p className="mt-1 text-[15px] leading-relaxed text-ink/80">{check.description}</p>
					</div>
					<div className="flex flex-wrap gap-1.5">
						{check.tests.map((test) => (
							<span key={test} className="rounded-md bg-card px-2.5 py-0.5 text-sm font-medium text-ink/85">
								{test}
							</span>
						))}
					</div>
				</div>

				{activeDataset && (
					<div className="mt-3 flex min-w-0 flex-nowrap items-center justify-between gap-2.5">
						<div className="flex min-w-0 shrink items-center gap-2">
							<span className="shrink-0 text-sm font-medium text-ink/75">Dataset:</span>
							<Select
								size="sm"
								surface="white"
								aria-label="Dataset in check details"
								value={activeDataset.id}
								onChange={(event) => {
									setModalDatasetId(event.target.value);
									setVisibleLimit(40);
								}}
								className="min-w-0"
							>
								{datasets.map((item) => (
									<option key={item.id} value={item.id}>
										{item.shortName} ({categoryCount(item, check.id)})
									</option>
								))}
							</Select>
						</div>
						<button
							type="button"
							onClick={() => onFilterInExplorer(check.id, activeDataset.id)}
							className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg bg-btn-muted px-2 text-sm font-medium text-btn-muted-ink transition hover:bg-btn-muted-hover"
						>
							Filter in explorer
							<ArrowRight size={16} />
						</button>
					</div>
				)}
			</div>

			<div className="flex min-h-[260px] flex-1 flex-col overflow-hidden rounded-2xl bg-surface p-2.5">
				<div className="flex shrink-0 flex-wrap items-center justify-between gap-3 pb-2">
					<div className="text-[15px] font-bold text-ink">
						Labeled conversations ({allMatching.length})
					</div>
					<label className="flex h-7 w-full items-center gap-2 rounded-lg bg-card px-2.5 sm:w-64">
						<Search size={14} className="text-control-muted" />
						<input
							value={modalQuery}
							onInput={(event) => {
								setModalQuery(event.target.value);
								setVisibleLimit(40);
							}}
							placeholder="Filter examples…"
							className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink/45"
						/>
						{modalQuery && (
							<button
								type="button"
								onClick={() => setModalQuery('')}
								className="inline-flex h-5 w-5 items-center justify-center rounded text-control-muted hover:bg-control"
								aria-label="Clear modal search"
							>
								<X size={12} />
							</button>
						)}
					</label>
				</div>
				<div className="flex min-h-0 flex-1 flex-col divide-y divide-divider overflow-y-auto rounded-xl bg-card scrollbar-thin">
					{activeDataset?.loaded === false ? (
						<LoadingDots />
					) : (
						<>
							{visibleRows.map((row) => (
								<button
									type="button"
									key={row.id}
									onClick={() => onOpenConversation(row, activeDataset?.id)}
									className="block w-full px-3 py-2 text-left transition hover:bg-card-hover"
								>
									<div className="flex items-center justify-between gap-2">
										<span className="text-sm font-medium text-ink/65">{row.id}</span>
										<ArrowUpRight size={18} className="shrink-0 text-ink" />
									</div>
									<div className="mt-0.5 line-clamp-2 text-[15px] leading-relaxed text-ink">
										{row.conversation.replaceAll('\n', ' ')}
									</div>
								</button>
							))}
							{allMatching.length > visibleLimit && (
								<div className="flex items-center justify-between bg-surface px-3.5 py-2.5 text-sm text-ink/75">
									<span>
										Showing {visibleLimit} of {allMatching.length}
									</span>
									<div className="flex items-center gap-1.5">
										<button
											type="button"
											onClick={() => setVisibleLimit((limit) => limit + 60)}
											className="inline-flex h-7 items-center rounded-lg bg-card px-2.5 text-sm font-medium text-control-ink hover:bg-control-hover"
										>
											Show 60 more
										</button>
										<button
											type="button"
											onClick={() => setVisibleLimit(allMatching.length)}
											className="inline-flex h-7 items-center rounded-lg bg-card px-2.5 text-sm font-medium text-control-ink hover:bg-control-hover"
										>
											Show all
										</button>
									</div>
								</div>
							)}
							{allMatching.length === 0 && (
								<div className="px-4 py-6 text-center text-[15px] text-ink/70">
									No matching rows for this behavior in {activeDataset?.shortName}.
								</div>
							)}
						</>
					)}
				</div>
			</div>
		</div>
	);
}

function App() {
	const [uploadedDatasets, setUploadedDatasets] = useState(loadUploadedDatasets);
	const [datasetLoadVersion, setDatasetLoadVersion] = useState(0);
	const datasets = useMemo(
		() => [...DATASETS.map((item) => ({ ...item })), ...uploadedDatasets],
		[uploadedDatasets, datasetLoadVersion],
	);

	const requestDatasetLoad = useCallback((id) => {
		const target = DATASETS.find((item) => item.id === id);
		if (!target || target.loaded) return;
		void ensureDatasetRows(id).finally(() => {
			setDatasetLoadVersion((version) => version + 1);
		});
	}, []);

	const [modalStack, setModalStack] = useState(() =>
		currentRoute() === '/about/'
			? [{ id: createModalId(), type: 'about', returnUrl: appPath('/'), fromHistory: false }]
			: [],
	);
	const [closingModalIds, setClosingModalIds] = useState([]);
	const closingTimersRef = useRef(new Map());

	const [sidebarWidth, setSidebarWidth] = useState(loadSidebarWidth);
	const [theme, setTheme] = useState(loadTheme);
	const [colorMode, setColorMode] = useState(loadColorMode);
	const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
	const [mobileMenuClosing, setMobileMenuClosing] = useState(false);
	const mobileMenuTimerRef = useRef(null);
	const [isScrolled, setIsScrolled] = useState(false);

	const openMobileMenu = useCallback(() => {
		if (mobileMenuTimerRef.current) {
			window.clearTimeout(mobileMenuTimerRef.current);
			mobileMenuTimerRef.current = null;
		}
		setMobileMenuClosing(false);
		setMobileMenuOpen(true);
	}, []);

	const closeMobileMenu = useCallback(() => {
		if (!mobileMenuOpen || mobileMenuClosing) return;
		setMobileMenuClosing(true);
		mobileMenuTimerRef.current = window.setTimeout(() => {
			mobileMenuTimerRef.current = null;
			setMobileMenuOpen(false);
			setMobileMenuClosing(false);
		}, 220);
	}, [mobileMenuClosing, mobileMenuOpen]);

	const [datasetImportMessage, setDatasetImportMessage] = useState('');
	const [datasetImportError, setDatasetImportError] = useState(false);
	const [toastBanner, setToastBanner] = useState(null);

	const [activeView, setActiveViewState] = useState(() => {
		const path = currentRoute();
		return path === '/tests/'
			? 'tests'
			: path === '/data/'
				? 'data'
				: path === '/add/'
					? 'add'
					: path === '/analyze/'
						? 'analyze'
						: 'home';
	});
	const [datasetId, setDatasetId] = useState(() => datasetFromUrl(datasets));
	const [testsDatasetId, setTestsDatasetId] = useState(() => datasetFromUrl(datasets) || 'heldout');
	const [query, setQuery] = useState('');
	const [categoryFilter, setCategoryFilter] = useState(() => checkFromUrl() || 'all');
	const [emptyOnly, setEmptyOnly] = useState(false);
	const [selectedId, setSelectedId] = useState('');
	const [copiedCli, setCopiedCli] = useState(false);

	const dataset = datasets.find((item) => item.id === datasetId) ?? datasets[0];
	const testsDataset = datasets.find((item) => item.id === testsDatasetId) ?? dataset;
	const rows = dataset.rows;

	useEffect(() => {
		if (activeView === 'data' && datasetId) {
			requestDatasetLoad(datasetId);
		}
	}, [activeView, datasetId, requestDatasetLoad]);

	const filteredRows = useMemo(() => {
		const needle = query.trim().toLowerCase();
		return rows.filter((row) => {
			const matchesCategory = categoryFilter === 'all' || row.expected_categories.includes(categoryFilter);
			const matchesEmpty = !emptyOnly || row.expected_categories.length === 0;
			const matchesSearch = !needle || `${row.id} ${row.conversation} ${row.notes ?? ''}`.toLowerCase().includes(needle);
			return matchesCategory && matchesEmpty && matchesSearch;
		});
	}, [rows, query, categoryFilter, emptyOnly]);

	const selectedRow = filteredRows.find((row) => row.id === selectedId) ?? filteredRows[0];
	const selectedIndex = selectedRow ? filteredRows.findIndex((row) => row.id === selectedRow.id) : -1;

	useEffect(() => {
		if (typeof document === 'undefined') return;
		const rootEl = document.documentElement;
		if (rootEl?.setAttribute) {
			rootEl.setAttribute('data-theme', theme);
			rootEl.setAttribute('data-mode', colorMode);
		}
		if (rootEl?.style) {
			rootEl.style.colorScheme = colorMode;
		}
		if (typeof document.querySelector === 'function') {
			const metaTheme = document.querySelector('meta[name="theme-color"]');
			const activeTheme = THEME_OPTIONS.find((item) => item.id === theme) ?? THEME_OPTIONS[0];
			if (metaTheme) {
				metaTheme.setAttribute('content', colorMode === 'dark' ? activeTheme.darkBg : activeTheme.lightBg);
			}
		}
	}, [theme, colorMode]);

	useEffect(() => {
		const handleScroll = () => setIsScrolled((window.scrollY || 0) > 4);
		handleScroll();
		window.addEventListener('scroll', handleScroll, { passive: true });
		return () => window.removeEventListener('scroll', handleScroll);
	}, []);

	const buildDataUrl = useCallback((id, checkId = 'all') => {
		const base = appPath('/data/');
		const params = new URLSearchParams();
		if (id) params.set('set', id);
		if (checkId && checkId !== 'all') params.set('check', checkId);
		const qs = params.toString();
		return qs ? `${base}?${qs}` : base;
	}, []);

	const navigateTo = useCallback(
		(nextView, { setId = datasetId, checkId = categoryFilter } = {}) => {
			const normalized = nextView === 'checks' ? 'tests' : nextView;
			let nextUrl = appPath('/');
			if (normalized === 'tests') nextUrl = appPath('/tests/');
			else if (normalized === 'add') nextUrl = appPath('/add/');
			else if (normalized === 'analyze') nextUrl = appPath('/analyze/');
			else if (normalized === 'data') nextUrl = buildDataUrl(setId, checkId);

			if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
				window.history.pushState({}, '', nextUrl);
			}
			setActiveViewState(normalized);
			closeMobileMenu();
		},
		[buildDataUrl, categoryFilter, closeMobileMenu, datasetId],
	);

	useEffect(() => {
		const syncPath = () => {
			const path = currentRoute();
			const urlDataset = datasetFromUrl(datasets);
			const urlCheck = checkFromUrl();
			setDatasetId(urlDataset);
			if (urlDataset) setTestsDatasetId(urlDataset);
			setCategoryFilter(urlCheck || 'all');
			setEmptyOnly(false);
			setActiveViewState(
				path === '/tests/'
					? 'tests'
					: path === '/data/'
						? 'data'
						: path === '/add/'
							? 'add'
							: path === '/analyze/'
								? 'analyze'
								: 'home',
			);
			if (path === '/about/') {
				setModalStack((stack) =>
					stack.some((modal) => modal.type === 'about')
						? stack
						: [...stack.slice(0, 2), { id: crypto.randomUUID(), type: 'about', returnUrl: appPath('/'), fromHistory: false }],
				);
			} else {
				setModalStack((stack) => stack.filter((modal) => modal.type !== 'about'));
			}
		};
		window.addEventListener('popstate', syncPath);
		return () => window.removeEventListener('popstate', syncPath);
	}, [datasets]);

	const selectDataset = useCallback(
		(id, { check = 'all', availableDatasets = datasets } = {}) => {
			if (!availableDatasets.some((item) => item.id === id)) return;
			setDatasetId(id);
			setTestsDatasetId(id);
			setSelectedId('');
			setQuery('');
			setCategoryFilter(check);
			setEmptyOnly(false);
			setActiveViewState('data');
			closeMobileMenu();
			const nextUrl = buildDataUrl(id, check);
			if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
				window.history.pushState({}, '', nextUrl);
			}
		},
		[buildDataUrl, closeMobileMenu, datasets],
	);

	const importDatasetContents = ({ fileName, contents }) => {
		setDatasetImportMessage('');
		setDatasetImportError(false);

		let parsedRows;
		try {
			parsedRows = parseJsonlContents(contents);
		} catch (error) {
			setDatasetImportMessage(error instanceof Error ? error.message : 'Could not read the JSONL contents.');
			setDatasetImportError(true);
			return;
		}

		const validationError = validateDatasetRows(parsedRows);
		if (validationError) {
			setDatasetImportMessage(validationError);
			setDatasetImportError(true);
			return;
		}

		const baseFileName = String(fileName ?? 'dataset.jsonl').split(/[\\/]/).pop().replace(/[\u0000-\u001f]/g, '').slice(0, 120) || 'dataset.jsonl';
		const name = baseFileName.replace(/\.jsonl$/i, '') || 'dataset';
		const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'dataset';
		let id = `upload-${slug}`;
		let suffix = 2;
		while (datasets.some((item) => item.id === id)) id = `upload-${slug}-${suffix++}`;

		const importedDataset = {
			id,
			name,
			shortName: name,
			file: baseFileName,
			kind: 'imported',
			description: `Imported from ${baseFileName}.`,
			rows: parsedRows.map(sanitizeDatasetRow),
			imported: true,
		};
		const nextDatasets = [...uploadedDatasets, importedDataset];
		setUploadedDatasets(nextDatasets);
		const persisted = persistUploadedDatasets(nextDatasets);

		const message = persisted
			? `Imported "${name}" (${parsedRows.length} rows).`
			: `Imported "${name}" (${parsedRows.length} rows) for this session only — browser storage is full.`;
		setDatasetImportMessage(message);
		setDatasetImportError(false);
		setToastBanner({ message, warning: !persisted });
		selectDataset(id, { availableDatasets: [...datasets, importedDataset] });
	};

	const deleteImportedDataset = (id) => {
		const target = uploadedDatasets.find((item) => item.id === id);
		if (!target) return;
		const nextDatasets = uploadedDatasets.filter((item) => item.id !== id);
		setUploadedDatasets(nextDatasets);
		persistUploadedDatasets(nextDatasets);
		if (datasetId === id) {
			setDatasetId('');
			setSelectedId('');
			if (activeView === 'data') {
				window.history.replaceState({}, '', appPath('/data/'));
			}
		}
		if (testsDatasetId === id) {
			setTestsDatasetId('heldout');
		}
		setToastBanner({ message: `Removed imported dataset "${target.name}".`, warning: false });
	};

	const runCommand = dataset.imported
		? ''
		: `uv run python -m app.evaluation.while_report --dataset src/app/evaluation/datasets/${dataset.file} --track`;

	const handleCopyCli = async () => {
		if (!runCommand) return;
		if (await copyToClipboard(runCommand)) {
			setCopiedCli(true);
			window.setTimeout(() => setCopiedCli(false), 1800);
		}
	};

	const resizeSidebar = (event) => {
		if (event.buttons !== 1) return;
		const nextWidth = Math.min(Math.round(window.innerWidth * 0.32), Math.max(210, event.clientX));
		setSidebarWidth(nextWidth);
		persistSidebarWidth(nextWidth);
	};

	useEffect(() => {
		if (!modalStack.length) return;
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = previousOverflow;
		};
	}, [modalStack.length]);

	useEffect(() => () => {
		for (const timer of closingTimersRef.current.values()) {
			window.clearTimeout(timer);
		}
		if (mobileMenuTimerRef.current) {
			window.clearTimeout(mobileMenuTimerRef.current);
		}
	}, []);

	const closeModal = useCallback(
		(id) => {
			const targetModal = modalStack.find((item) => item.id === id);
			if (!targetModal || closingModalIds.includes(id)) return;
			setClosingModalIds((ids) => (ids.includes(id) ? ids : [...ids, id]));
			const timer = window.setTimeout(() => {
				closingTimersRef.current.delete(id);
				setModalStack((stack) => stack.filter((item) => item.id !== id));
				setClosingModalIds((ids) => ids.filter((modalId) => modalId !== id));
				if (targetModal.type === 'about' && currentRoute() === '/about/') {
					if (targetModal.fromHistory) window.history.back();
					else window.history.replaceState({}, '', targetModal.returnUrl || appPath('/'));
				}
			}, 220);
			closingTimersRef.current.set(id, timer);
		},
		[closingModalIds, modalStack],
	);

	useEffect(() => {
		const handleKeyDown = (event) => {
			if (event.key !== 'Escape') return;
			const topModal = modalStack.at(-1);
			if (topModal && !closingModalIds.includes(topModal.id)) {
				event.preventDefault();
				closeModal(topModal.id);
			} else if (mobileMenuOpen) {
				event.preventDefault();
				closeMobileMenu();
			}
		};
		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [closeMobileMenu, closeModal, closingModalIds, mobileMenuOpen, modalStack]);

	const openConversationModal = (row, sourceDatasetId = dataset.id) => {
		if (!row) return;
		setModalStack((stack) => {
			if (stack.some((item) => closingModalIds.includes(item.id))) return stack;
			const next = { id: createModalId(), type: 'conversation', rowId: row.id, row, datasetId: sourceDatasetId };
			// Keep conversation popup focused: replace an existing conversation modal, or step right over a check modal
			if (stack.at(-1)?.type === 'conversation') return [...stack.slice(0, -1), next];
			return [...stack.slice(0, 2), next];
		});
	};

	const openAboutModal = () => {
		if (modalStack.some((item) => item.type === 'about') || modalStack.some((item) => closingModalIds.includes(item.id))) return;
		const returnUrl = `${window.location.pathname}${window.location.search}`;
		window.history.pushState({ modal: 'about', returnUrl }, '', appPath('/about/'));
		setModalStack((stack) => [
			...stack.slice(0, 2),
			{ id: createModalId(), type: 'about', returnUrl, fromHistory: true },
		]);
	};

	const openCheckModal = (checkId, sourceDatasetId) => {
		if (!checkId || modalStack.some((item) => closingModalIds.includes(item.id))) return;
		setModalStack((stack) => [
			...stack.slice(0, 2),
			{
				id: createModalId(),
				type: 'check',
				checkId,
				datasetId: sourceDatasetId || (activeView === 'tests' ? testsDataset.id : dataset.id),
			},
		]);
	};

	const activeHighlightChecks = categoryFilter === 'all' ? (selectedRow?.expected_categories ?? []) : [categoryFilter];
	const activeSidebarDatasetId = activeView === 'data' ? datasetId : '';
	const contextDatasetId = activeView === 'tests' ? testsDataset.id : dataset.id;
	const isDatasetDetailView = activeView === 'data' && Boolean(datasetId);

	const sidebarContent = (
		<div className="flex h-full flex-col overflow-hidden bg-page px-2.5 pt-3 pb-2.5">
			<div className="flex items-center justify-between gap-2 px-1">
				<a
					className="flex items-center gap-2.5"
					href={appPath('/')}
					onClick={(event) => {
						event.preventDefault();
						navigateTo('home');
					}}
				>
					<div className="veritas-brand-mark flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-fg">
						<svg
							viewBox="0 0 24 24"
							width={19}
							height={19}
							fill="none"
							stroke="currentColor"
							strokeWidth={2.2}
							strokeLinecap="round"
							aria-hidden="true"
						>
							<line x1="4.5" y1="13" x2="4.5" y2="19" />
							<line x1="9.5" y1="7" x2="9.5" y2="19" />
							<line x1="14.5" y1="10" x2="14.5" y2="19" />
							<line x1="19.5" y1="5" x2="19.5" y2="19" />
						</svg>
					</div>
					<div className="text-lg font-bold tracking-tight text-ink">veritasAgt</div>
				</a>
				<button
					type="button"
					onClick={closeMobileMenu}
					aria-label="Close navigation"
					className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-control text-control-ink lg:hidden"
				>
					<X size={16} />
				</button>
			</div>

			<nav className="mt-5 space-y-2.5">
				<NavItem icon={Sparkles} active={activeView === 'home'} onClick={() => navigateTo('home')}>
					Overview
				</NavItem>
				<NavItem
					icon={Database}
					active={activeView === 'data'}
					onClick={() => {
						setDatasetId('');
						setSelectedId('');
						navigateTo('data', { setId: '', checkId: 'all' });
					}}
				>
					Data explorer
				</NavItem>
				<NavItem icon={FileCheck2} active={activeView === 'tests'} onClick={() => navigateTo('tests')}>
					<span>Tests</span>
					<span className="ml-auto text-sm opacity-75">{CHECKS.length}</span>
				</NavItem>
				<NavItem icon={Upload} active={activeView === 'add'} onClick={() => navigateTo('add')}>
					Add dataset
				</NavItem>
				<NavItem icon={Terminal} active={activeView === 'analyze'} onClick={() => navigateTo('analyze')}>
					Live mode
				</NavItem>
			</nav>

			<div className="mt-7 px-2 text-sm font-bold uppercase tracking-[.08em] text-ink/60">
				Datasets
			</div>
			<SidebarDatasetsList
				datasets={datasets}
				activeDatasetId={activeSidebarDatasetId}
				activeView={activeView}
				testsDatasetId={testsDataset.id}
				onSelect={(id) => selectDataset(id)}
			/>

			<div className="mt-7 shrink-0">
				<div className="rounded-xl bg-surface p-3">
					<div className="flex items-center justify-between gap-2">
						<div className="flex min-w-0 items-center gap-1.5 text-[15px] font-bold text-ink">
							<Activity size={16} className="shrink-0 text-accent" />
							<span className="truncate">{dataset.imported ? 'Imported dataset' : 'Local evaluation'}</span>
						</div>
						{!dataset.imported && (
							<button
								type="button"
								onClick={handleCopyCli}
								aria-label="Copy evaluation command"
								title={copiedCli ? 'Copied command' : runCommand}
								className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink transition hover:opacity-75"
							>
								{copiedCli ? <Check size={17} /> : <Copy size={17} />}
							</button>
						)}
					</div>
					<p className="mt-2 text-sm leading-relaxed text-ink/80">
						{dataset.imported
							? 'Saved in browser storage. Built-in datasets can run the local evaluator via CLI.'
							: 'Run the While-style evaluator locally on this dataset with python -m app.evaluation.while_report (--track to log).'}
					</p>
				</div>
			</div>
		</div>
	);

	return (
		<div
			data-theme={theme}
			data-mode={colorMode}
			className="veritas-shell min-h-screen select-text bg-page font-sans text-ink"
		>
			<a
				href="#main-content"
				className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:font-bold focus:text-ink focus:shadow-lg"
			>
				Skip to content
			</a>
			<aside
				aria-label="Sidebar navigation"
				style={{ width: `${sidebarWidth}px` }}
				className="fixed inset-y-0 left-0 z-20 hidden bg-page lg:block"
			>
				{sidebarContent}
			</aside>
			<div
				role="separator"
				tabIndex={0}
				aria-label="Resize sidebar (double-click to reset)"
				aria-orientation="vertical"
				aria-valuemin={196}
				aria-valuemax={360}
				aria-valuenow={Math.round(sidebarWidth)}
				title="Drag to resize sidebar · double-click to reset"
				onDblClick={() => {
					setSidebarWidth(244);
					persistSidebarWidth(244);
				}}
				onKeyDown={(event) => {
					if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
						event.preventDefault();
						const next = Math.min(360, Math.max(196, sidebarWidth + (event.key === 'ArrowRight' ? 12 : -12)));
						setSidebarWidth(next);
						persistSidebarWidth(next);
					} else if (event.key === 'Home') {
						event.preventDefault();
						setSidebarWidth(244);
						persistSidebarWidth(244);
					}
				}}
				onPointerDown={(event) => {
					event.currentTarget.setPointerCapture(event.pointerId);
					resizeSidebar(event);
				}}
				onPointerMove={resizeSidebar}
				className="fixed inset-y-0 z-30 hidden w-1.5 cursor-col-resize lg:block"
				style={{ left: `${sidebarWidth - 3}px` }}
			/>

			{mobileMenuOpen && (
				<div className={`fixed inset-0 z-40 lg:hidden ${mobileMenuClosing ? 'pointer-events-none' : ''}`}>
					<button
						type="button"
						aria-label="Close navigation backdrop"
						className={`veritas-backdrop absolute inset-0 border-0 bg-backdrop outline-none focus:outline-none focus-visible:outline-none ${
							mobileMenuClosing ? 'animate-[backdrop-out_.22s_ease-in_forwards]' : 'animate-[page-fade_.22s_ease-out]'
						}`}
						onClick={closeMobileMenu}
					/>
					<aside
						aria-label="Mobile navigation"
						className={`relative h-full w-[272px] max-w-[calc(100vw-48px)] border-0 bg-page shadow-none ring-0 outline-none focus:outline-none focus-visible:outline-none ${
							mobileMenuClosing ? 'animate-[nav-out_.22s_ease-in_forwards]' : 'animate-[nav-in_.26s_var(--ui-ease-out)]'
						}`}
					>
						{sidebarContent}
					</aside>
				</div>
			)}

			<div
				className={`flex min-h-screen flex-col lg:pl-[var(--sidebar-w)] ${isDatasetDetailView ? 'lg:h-screen lg:overflow-hidden' : ''}`}
				style={{ '--sidebar-w': `${sidebarWidth}px` }}
			>
				<header
					className={`sticky top-0 z-10 flex h-[60px] shrink-0 items-center justify-between gap-2 bg-page px-3.5 py-3 transition-[background-color,box-shadow] duration-200 sm:gap-4 lg:px-6 ${
						isScrolled ? 'veritas-header-scrolled' : 'shadow-none'
					}`}
				>
					<div className="flex min-w-0 items-center gap-2 lg:gap-3">
						<button
							type="button"
							onClick={openMobileMenu}
							aria-label="Open navigation menu"
							aria-expanded={mobileMenuOpen && !mobileMenuClosing}
							className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-control text-control-ink hover:bg-control-hover lg:hidden"
						>
							<Menu size={20} strokeWidth={2.5} />
						</button>
						<nav
							aria-label="Breadcrumb"
							className="flex min-w-0 items-center gap-1.5 text-sm font-normal text-ink/75"
						>
							<button
								type="button"
								onClick={() => navigateTo('home')}
								className="shrink-0 font-bold text-ink hover:underline lg:hidden"
							>
								veritasAgt
							</button>
							<ChevronRight size={14} className="shrink-0 text-ink/45" />
							{activeView === 'data' && datasetId ? (
								<>
									<button
										type="button"
										onClick={() => {
											setDatasetId('');
											setSelectedId('');
											navigateTo('data', { setId: '', checkId: 'all' });
										}}
										className="shrink-0 hover:text-ink hover:underline"
									>
										Data explorer
									</button>
									<ChevronRight size={14} className="shrink-0 text-ink/45" />
									<span aria-current="page" className="truncate text-ink">
										{dataset.name}
									</span>
								</>
							) : (
								<span aria-current="page" className="truncate text-ink">
									{activeView === 'data'
										? 'Data explorer'
										: activeView === 'tests'
											? 'Tests'
											: activeView === 'add'
												? 'Add dataset'
												: activeView === 'analyze'
													? 'Live mode'
													: 'Overview'}
								</span>
							)}
						</nav>
					</div>

					<div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
						<Select
							size="topbar"
							aria-label="Color theme"
							title="Switch color theme"
							value={theme}
							onChange={(event) => {
								const next = event.target.value;
								setTheme(next);
								persistTheme(next);
							}}
							className="max-w-[104px] sm:max-w-none"
						>
							{THEME_OPTIONS.map((item) => (
								<option key={item.id} value={item.id}>
									{item.label}
								</option>
							))}
						</Select>
						<button
							type="button"
							onClick={() => {
								const next = colorMode === 'dark' ? 'light' : 'dark';
								setColorMode(next);
								persistColorMode(next);
							}}
							aria-label={colorMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
							aria-pressed={colorMode === 'dark'}
							title={colorMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
							className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-control text-control-ink transition hover:bg-control-hover"
						>
							{colorMode === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
						</button>
						<button
							type="button"
							onClick={openAboutModal}
							aria-label="About veritasAgt"
							title="About veritasAgt"
							className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-control text-control-ink transition hover:bg-control-hover"
						>
							<Info size={19} />
						</button>
					</div>
				</header>

				<main
					id="main-content"
					tabIndex={-1}
					className={`mx-auto flex w-full max-w-[1440px] min-w-0 flex-1 flex-col px-3.5 pt-2 outline-none lg:px-6 lg:pt-2 ${
						isDatasetDetailView ? 'min-h-0 pb-10 lg:pb-4' : 'pb-10 lg:pb-8'
					}`}
				>
					{toastBanner && (
						<div
							role="status"
							className={`mb-4 flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-[15px] leading-relaxed ${
								toastBanner.warning ? 'bg-warning-bg text-warning-ink' : 'bg-surface text-ink'
							}`}
						>
							<span>{toastBanner.message}</span>
							<button
								type="button"
								onClick={() => setToastBanner(null)}
								aria-label="Dismiss notification"
								className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-card text-control-ink hover:bg-control-hover"
							>
								<X size={14} />
							</button>
						</div>
					)}

					<div
						key={`${activeView}-${activeView === 'data' ? datasetId : ''}`}
						className="veritas-page-enter flex min-h-0 flex-1 flex-col"
					>
					{activeView === 'home' ? (
						<OverviewPage
							datasets={datasets}
							onOpenDataset={(id) => selectDataset(id)}
							onOpenCheck={(id, scopedDatasetId) => openCheckModal(id, scopedDatasetId)}
						/>
					) : activeView === 'add' ? (
						<AddDatasetPage
							uploadedDatasets={uploadedDatasets}
							importMessage={datasetImportMessage}
							importError={datasetImportError}
							onImportContents={importDatasetContents}
							onOpenDataset={(id) => selectDataset(id)}
							onDeleteDataset={deleteImportedDataset}
						/>
					) : activeView === 'analyze' ? (
						<AnalyzePage />
					) : activeView === 'data' ? (
						datasetId ? (
							<DatasetPage
								dataset={dataset}
								rows={rows}
								loading={Boolean(datasetId && dataset.loaded === false)}
								filteredRows={filteredRows}
								selectedRow={selectedRow}
								selectedIndex={selectedIndex}
								categoryFilter={categoryFilter}
								setCategoryFilter={(nextCategory) => {
									setCategoryFilter(nextCategory);
									const nextUrl = buildDataUrl(datasetId, nextCategory);
									window.history.replaceState({}, '', nextUrl);
								}}
								query={query}
								setQuery={setQuery}
								emptyOnly={emptyOnly}
								setEmptyOnly={setEmptyOnly}
								setSelectedId={setSelectedId}
								activeHighlightChecks={activeHighlightChecks}
								onOpenConversation={(row) => openConversationModal(row, dataset.id)}
								onClearFilters={() => {
									setQuery('');
									setCategoryFilter('all');
									setEmptyOnly(false);
									window.history.replaceState({}, '', buildDataUrl(datasetId, 'all'));
								}}
							/>
						) : (
							<DatasetsPage
								datasets={datasets}
								onOpenDataset={(id) => selectDataset(id)}
								onAddDataset={() => navigateTo('add')}
								onDeleteDataset={deleteImportedDataset}
							/>
						)
					) : (
						<ChecksView
							datasets={datasets}
							activeDataset={testsDataset}
							onChangeDataset={(id) => setTestsDatasetId(id)}
							onFilter={(id, targetDatasetId) => {
								const chosen = targetDatasetId || contextDatasetId;
								selectDataset(chosen, { check: id });
							}}
							onOpenCheck={(id, targetDatasetId) => openCheckModal(id, targetDatasetId)}
						/>
					)}
					</div>
				</main>
			</div>

			{modalStack.map((modal, index) => {
				const isTop = index === modalStack.length - 1;
				const isClosing = closingModalIds.includes(modal.id);

				if (modal.type === 'about') {
					return (
						<Modal
							key={modal.id}
							title="About veritasAgt"
							depth={index}
							active={isTop}
							closing={isClosing}
							onClose={() => closeModal(modal.id)}
						>
							<div className="w-full max-w-[760px] shrink-0 space-y-8 text-[15px] leading-relaxed text-ink">
								<div>
									<div className="text-sm font-bold uppercase tracking-[.06em] text-ink/75">
										Analysis pipeline
									</div>
									<ol className="mt-3 space-y-2.5 text-[15px] leading-relaxed">
										<li>
											<span className="font-bold">1.</span> Parses messages and preserves explicit speaker labels without inventing identities.
										</li>
										<li>
											<span className="font-bold">2.</span> Extracts testable factual claims while skipping questions, opinions, hypotheticals, and metaphors.
										</li>
										<li>
											<span className="font-bold">3.</span> Detects genuine contradictions while excluding corrections and different time periods.
										</li>
										<li>
											<span className="font-bold">4.</span> Checks claims against conversation context or supplied sources; claims without sources stay{' '}
											<strong>UNVERIFIED</strong>, never false.
										</li>
										<li>
											<span className="font-bold">5.</span> Flags observable misrepresentation patterns, semantic category errors, and logical fallacies.
										</li>
										<li>
											<span className="font-bold">6.</span> Outputs structured findings keeping <strong>severity (0–5)</strong> separate from{' '}
											<strong>confidence (0–100)</strong> with supporting text snippets and limitations.
										</li>
									</ol>
								</div>

								<div className="space-y-3 text-[15px] leading-relaxed">
									<div className="text-sm font-bold uppercase tracking-[.06em] text-ink/75">
										Offline mode, providers & this explorer
									</div>
									<p>
										By default, veritasAgt runs offline with <code className="rounded bg-surface px-1.5 py-0.5 text-sm">VERITAS_PROVIDER=none</code> using conservative pattern checks. Configure <code className="rounded bg-surface px-1.5 py-0.5 text-sm">.env</code> to enable OpenAI, Anthropic, a local OpenAI-compatible model, or an external JSON evidence endpoint.
									</p>
									<p>
										This web UI is an offline dataset and label explorer for reviewing conversation collections and expected behavior checks. Run <code className="rounded bg-surface px-1.5 py-0.5 text-sm">python -m app.evaluation.while_report --track</code> locally to evaluate predictions and view score charts in While.
									</p>
								</div>

								<div className="flex flex-wrap items-center justify-between gap-4 pt-1">
									<a
										className="inline-flex h-7 items-center gap-1 rounded-lg bg-control px-2 text-sm font-medium text-control-ink hover:bg-control-hover"
										href="https://github.com/devieffe/veritasAgt-ai"
										target="_blank"
										rel="noopener noreferrer"
									>
										View repo
										<ArrowUpRight size={16} />
									</a>
									<span className="text-sm text-ink/60">2026 veritasAgt</span>
								</div>
							</div>
						</Modal>
					);
				}

				if (modal.type === 'conversation') {
					const modalDataset = datasets.find((item) => item.id === modal.datasetId) ?? dataset;
					const navList = modal.datasetId === dataset.id && activeView === 'data' ? filteredRows : modalDataset.rows;
					const currentIdx = navList.findIndex((item) => item.id === modal.rowId);
					const modalRow = (currentIdx >= 0 ? navList[currentIdx] : null) ?? modal.row;
					const hasNav = currentIdx >= 0;

					const stepConversation = (delta) => {
						const next = navList[currentIdx + delta];
						if (!next) return;
						setModalStack((stack) =>
							stack.map((item) =>
								item.id === modal.id ? { ...item, rowId: next.id, row: next } : item,
							),
						);
						if (modal.datasetId === dataset.id && activeView === 'data') {
							setSelectedId(next.id);
						}
					};

					return (
						<Modal
							key={modal.id}
							title={modalRow.id}
							depth={index}
							active={isTop}
							closing={isClosing}
							onClose={() => closeModal(modal.id)}
							headerActions={
								hasNav && (
									<div className="flex items-center gap-1.5">
										<span className="hidden text-sm font-medium text-ink/65 sm:inline">
											{currentIdx + 1} / {navList.length}
										</span>
										<button
											type="button"
											onClick={() => stepConversation(-1)}
											disabled={currentIdx <= 0}
											aria-label="Previous conversation"
											className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink transition hover:opacity-75 disabled:cursor-not-allowed disabled:opacity-30"
										>
											<ChevronLeft size={19} />
										</button>
										<button
											type="button"
											onClick={() => stepConversation(1)}
											disabled={currentIdx >= navList.length - 1}
											aria-label="Next conversation"
											className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink transition hover:opacity-75 disabled:cursor-not-allowed disabled:opacity-30"
										>
											<ChevronRight size={19} />
										</button>
									</div>
								)
							}
						>
							<div className="flex max-h-full min-h-0 flex-col overflow-hidden rounded-2xl bg-surface p-2.5">
								<CaseDetail
									variant="modal"
									row={modalRow}
									highlightChecks={modalRow.expected_categories}
								/>
							</div>
						</Modal>
					);
				}

				const modalCheck = CHECKS.find((item) => item.id === modal.checkId);
				if (!modalCheck) return null;
				return (
					<Modal
						key={modal.id}
						title={modalCheck.short}
						depth={index}
						active={isTop}
						closing={isClosing}
						onClose={() => closeModal(modal.id)}
					>
						<CheckModalContent
							check={modalCheck}
							datasets={datasets}
							initialDatasetId={modal.datasetId || contextDatasetId}
							onRequestDatasetLoad={requestDatasetLoad}
							onOpenConversation={(row, dsId) => openConversationModal(row, dsId)}
							onFilterInExplorer={(checkId, dsId) => {
								setModalStack([]);
								setClosingModalIds([]);
								selectDataset(dsId, { check: checkId });
							}}
						/>
					</Modal>
				);
			})}
		</div>
	);
}

export default App;
