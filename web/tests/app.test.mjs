import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createServer } from 'vite';

function createFakeElement(tag, ns = 'http://www.w3.org/1999/xhtml') {
	return {
		nodeType: 1,
		tagName: String(tag).toUpperCase(),
		localName: String(tag).toLowerCase(),
		namespaceURI: ns,
		style: { setProperty() {}, removeProperty() {} },
		childNodes: [],
		attributes: {},
		setAttribute(k, v) {
			this.attributes[k] = String(v);
		},
		removeAttribute(k) {
			delete this.attributes[k];
		},
		addEventListener() {},
		removeEventListener() {},
		focus() {},
		scrollIntoView() {},
		querySelectorAll() {
			return [];
		},
		getBoundingClientRect() {
			return { top: 0, bottom: 0, height: 0 };
		},
		remove() {
			this.parentNode?.removeChild(this);
		},
		insertBefore(child, ref) {
			if (child.nodeType === 11) {
				for (const nested of [...child.childNodes]) this.insertBefore(nested, ref);
				return child;
			}
			const idx = ref ? this.childNodes.indexOf(ref) : -1;
			if (idx >= 0) this.childNodes.splice(idx, 0, child);
			else this.childNodes.push(child);
			child.parentNode = this;
			return child;
		},
		appendChild(child) {
			return this.insertBefore(child, null);
		},
		removeChild(child) {
			const idx = this.childNodes.indexOf(child);
			if (idx >= 0) this.childNodes.splice(idx, 1);
			child.parentNode = null;
			return child;
		},
		get firstChild() {
			return this.childNodes[0] || null;
		},
		get nextSibling() {
			if (!this.parentNode) return null;
			const idx = this.parentNode.childNodes.indexOf(this);
			return this.parentNode.childNodes[idx + 1] || null;
		},
	};
}

function collectElements(node, out = []) {
	if (!node || node.nodeType !== 1) return out;
	out.push(node);
	for (const child of node.childNodes || []) collectElements(child, out);
	return out;
}

function textContent(node) {
	if (!node) return '';
	if (node.nodeType === 3) return node.data || '';
	return (node.childNodes || []).map(textContent).join('');
}

let vite;
let preact;
let App;

before(async () => {
	vite = await createServer({
		server: { middlewareMode: true, hmr: false, ws: false },
		appType: 'custom',
		ssr: { noExternal: true },
	});
	preact = await vite.ssrLoadModule('preact');
	({ default: App } = await vite.ssrLoadModule('/src/App.jsx'));
});

after(async () => {
	await vite?.close();
});

async function mountRoute(url) {
	const root = createFakeElement('div');
	globalThis.window = {
		location: new URL(`http://localhost${url}`),
		history: { pushState() {}, replaceState() {} },
		addEventListener() {},
		removeEventListener() {},
		scrollTo() {},
		scrollY: 0,
		innerWidth: 1280,
	};
	globalThis.document = {
		body: createFakeElement('body'),
		activeElement: null,
		getElementById: () => root,
		createElement: (tag) => createFakeElement(tag),
		createElementNS: (ns, tag) => createFakeElement(tag, ns),
		createTextNode: (data) => ({
			nodeType: 3,
			data: String(data),
			remove() {
				this.parentNode?.removeChild(this);
			},
		}),
		createDocumentFragment: () => ({ ...createFakeElement('#fragment'), nodeType: 11 }),
	};
	preact.render(preact.h(App, null), root);
	await new Promise((r) => setTimeout(r, 25));
	return root;
}

describe('Preact App route & a11y/security smoke suite', () => {
	it('renders all primary routes with skip link, main landmark, and nav accessibility', async () => {
		for (const url of ['/', '/data/', '/data/?set=work-logs', '/tests/', '/add/', '/analyze/']) {
			const root = await mountRoute(url);
			const elements = collectElements(root);

			const skipLink = elements.find((el) => el.tagName === 'A' && el.attributes.href === '#main-content');
			assert.ok(skipLink, `Missing skip link on ${url}`);

			const main = elements.find((el) => el.tagName === 'MAIN' && el.attributes.id === 'main-content');
			assert.ok(main, `Missing main landmark on ${url}`);

			const sidebar = elements.find(
				(el) => el.tagName === 'ASIDE' && el.attributes['aria-label'] === 'Sidebar navigation',
			);
			assert.ok(sidebar, `Missing sidebar aria-label on ${url}`);

			preact.render(null, root);
		}
	});

	it('renders Data Explorer rows without nested buttons or broken ARIA', async () => {
		const root = await mountRoute('/data/?set=work-logs');
		const elements = collectElements(root);
		const buttons = elements.filter((el) => el.tagName === 'BUTTON');
		for (const button of buttons) {
			const nestedButton = collectElements(button)
				.slice(1)
				.find((desc) => desc.tagName === 'BUTTON');
			assert.equal(nestedButton, undefined, 'Nested <button> detected inside another <button>');
		}
		preact.render(null, root);
	});

	it('opens the About modal cleanly with safe external rel attributes', async () => {
		const root = await mountRoute('/about/');
		const elements = collectElements(root);
		const dialog = elements.find((el) => el.attributes.role === 'dialog');
		assert.ok(dialog, 'Expected About modal dialog');
		assert.equal(dialog.attributes['aria-label'], 'About veritasAgt');

		const externalLink = elements.find((el) => el.tagName === 'A' && el.attributes.target === '_blank');
		assert.ok(externalLink, 'Expected external repo link');
		assert.equal(externalLink.attributes.rel, 'noopener noreferrer');
		assert.match(textContent(dialog), /veritasAgt/);

		preact.render(null, root);
	});

	it('renders Overview metadata totals and Live mode controls cleanly', async () => {
		const homeRoot = await mountRoute('/');
		assert.match(textContent(homeRoot), /8 sets/);
		assert.match(textContent(homeRoot), /1,387 rows/);
		preact.render(null, homeRoot);

		const analyzeRoot = await mountRoute('/analyze/');
		assert.match(textContent(analyzeRoot), /Live mode/);
		assert.match(textContent(analyzeRoot), /UI drawer conflict/);
		preact.render(null, analyzeRoot);
	});

	it('renders topbar theme selector with 5 schemes and light/dark mode toggle', async () => {
		const root = await mountRoute('/');
		const elements = collectElements(root);

		const shell = elements.find((el) => el.attributes['data-theme']);
		assert.ok(shell, 'Expected themed shell wrapper');
		assert.equal(shell.attributes['data-theme'], 'google');
		assert.equal(shell.attributes['data-mode'], 'light');

		const themeSelect = elements.find((el) => el.tagName === 'SELECT' && el.attributes['aria-label'] === 'Color theme');
		assert.ok(themeSelect, 'Expected topbar color theme dropdown');
		const optionValues = collectElements(themeSelect)
			.filter((el) => el.tagName === 'OPTION')
			.map((el) => el.attributes.value);
		assert.deepEqual(optionValues, ['google', 'ux', 'monochrome', 'plum', 'cyber-beige']);

		const modeButton = elements.find(
			(el) => el.tagName === 'BUTTON' && el.attributes['aria-label'] === 'Switch to dark mode',
		);
		assert.ok(modeButton, 'Expected light/dark toggle button in topbar');

		preact.render(null, root);
	});
});
