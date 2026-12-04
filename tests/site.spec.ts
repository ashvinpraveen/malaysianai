import { test, expect } from '@playwright/test';
import cachedEpisodes from '../src/data/podcast-cache.json' with { type: 'json' };
import { episodeNumbers, type PodcastEpisode } from '../src/lib/podcast';
import { displayTitle } from '../src/lib/podcast-title';
import { profiles } from '../src/data/profiles';

// Keep tests deterministic and avoid making requests to event/payment providers.
test.beforeEach(async ({ page }) => {
	await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
});

test('public destinations load and the hero uses responsive images', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', error => errors.push(error.message));
	for (const [path, heading] of [
		['/', 'Learn, build and'], ['/residency', 'Join the Malaysian.ai residency'], ['/residency/accountability', 'Accountability Mondays'],
		['/residents', 'Meet the residents'], ['/resident-teams', 'Meet the resident teams'], ['/residents/andrew-gostishchev', 'Andrew Gostishchev'], ['/directory', 'Company directory'], ['/contact', 'Get in touch'], ['/brand', 'Brand'], ['/blog', 'Malaysian AI Blog'],
		['/podcast', 'Malaysian AI podcast'],
	]) {
		const response = await page.goto(path);
		expect(response?.status()).toBe(200);
		await expect(page.getByRole('heading', { level: 1 })).toContainText(heading);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
	}
	await page.goto('/');
	const heroImages = page.locator('.hero-art');
	await expect(heroImages).toHaveCount(1);
	const heroSources = await heroImages.evaluateAll((images: HTMLImageElement[]) =>
		images.map(image => ({ loaded: image.complete && image.naturalWidth > 0, srcset: image.srcset })),
	);
	for (const image of heroSources) {
		expect(image.srcset).toMatch(/640w.*(1024w.*1672w|1122w)/);
		expect(image.loaded).toBe(true);
	}
	expect(errors).toEqual([]);
});

test('every resident profile shows its portraits and links without overflowing', async ({ page }) => {
	for (const profile of profiles) {
		const response = await page.goto(`/residents/${profile.slug}`);
		expect(response?.status()).toBe(200);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(profile.name);
		const portraits = page.locator('.profile-portrait');
		await expect(portraits).toHaveCount(profile.portraits.length);
		expect(await portraits.evaluateAll((images: HTMLImageElement[]) => images.every(image => image.complete && image.naturalWidth > 0))).toBe(true);
		await expect(page.locator('.profile-links a')).toHaveCount(new Set([...profile.workLinks, ...profile.profileLinks].map(link => link.href)).size);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
	}
});

test('Hong Bing profile links his personal site without outdated project details', async ({ page }) => {
	await page.goto('/residents/hong-bing');
	await expect(page.locator('.profile-links').getByRole('link', { name: /Personal site/ })).toHaveAttribute('href', 'https://hong.build');
	await expect(page.locator('.profile-links').getByRole('link', { name: /AI Hackerdorm/ })).toHaveAttribute('href', 'https://www.aihackerdorm.com/');
	await expect(page.locator('.profile-links').getByRole('link', { name: /LinkedIn/ })).toHaveAttribute('href', 'https://www.linkedin.com/in/hong-bing');
	await expect(page.locator('.profile-links .profile-link-label')).toHaveText(['Personal site', 'LinkedIn', 'AI Hackerdorm']);
	await expect(page.locator('.profile-actions .site-button')).toHaveAttribute('href', 'https://hong.build');
	await expect(page.locator('.profile-kicker')).toHaveText('Building in stealth');
	await expect(page.locator('[aria-labelledby="work-title"]')).toHaveCount(0);
	expect(await page.content()).not.toMatch(/codekite|third-party APIs|broken integrations/i);
	const person = await page.locator('script[type="application/ld+json"]').evaluateAll(scripts =>
		scripts.map(script => JSON.parse(script.textContent || '{}')).find(data => data['@type'] === 'ProfilePage').mainEntity);
	expect(person.sameAs).toContain('https://hong.build');
	await page.getByRole('link', { name: 'All residents' }).click();
	const card = page.locator('a.person[href="/residents/hong-bing"]');
	await expect(card).not.toContainText('CodeKite');
	await expect(card.locator('.person-building')).toHaveText('Building in stealth');
	await expect(card.getByRole('heading', { name: 'Hong Bing' })).toBeVisible();
});

test('Brendan profile connects AISEA and Barkive with their logos', async ({ page }) => {
	await page.goto('/residents/brendan-beh');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Brendan Beh');
	const organisations = page.locator('.profile-organisations');
	await expect(organisations.getByRole('link', { name: 'AISEA', exact: true })).toHaveAttribute('href', 'https://www.aisea.builders/en');
	await expect(organisations.getByRole('link', { name: 'Barkive', exact: true })).toHaveAttribute('href', 'https://trybarkive.com/');
	expect(await organisations.locator('img').evaluateAll((images: HTMLImageElement[]) => images.length === 2 && images.every(image => image.complete && image.naturalWidth > 0))).toBe(true);
	await expect(page.locator('.profile-links').getByRole('link', { name: /AISEA builder profile/ })).toHaveAttribute('href', 'https://www.aisea.builders/en/builders/eigenfunction');
});

test('residents page links every resident to their profile', async ({ page }) => {
	await page.goto('/residents');
	await expect(page.locator('.person')).toHaveCount(profiles.length);
	for (const profile of profiles) {
		const card = page.locator(`a.person[href="/residents/${profile.slug}"]`);
		await expect(card.getByRole('heading', { level: 2 })).toHaveText(profile.name);
		await expect(card.locator('img:not(.person-portrait-light)')).toHaveCount(profile.portraits.length);
	}
	const pinned = profiles.filter(profile => profile.pinned);
	for (const [index, profile] of pinned.entries()) {
		await expect(page.locator('a.person').nth(index)).toHaveAttribute('href', `/residents/${profile.slug}`);
	}
	await expect(page.getByRole('link', { name: 'Meet the resident teams' })).toHaveAttribute('href', '/resident-teams');
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test('resident teams page lists A47 Media with its website and logo', async ({ page }) => {
	await page.goto('/resident-teams');
	const resident = page.locator('.resident').filter({ hasText: 'A47 Media' });
	await expect(resident).toHaveCount(1);
	await expect(resident.getByRole('link', { name: 'A47 Media', exact: true })).toHaveAttribute('href', 'https://a47media.com');
	const logo = resident.locator('img');
	await expect(logo).toHaveAttribute('src', '/images/companies/a47media.png');
	await expect.poll(() => logo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThanOrEqual(128);
});

test('hero fetches one theme and keeps artwork visible during a delayed theme switch', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'dark' });
	const heroRequests: string[] = [];
	page.on('request', request => {
		if (request.url().includes('/_astro/hero-fibonacci')) heroRequests.push(request.url());
	});
	await page.goto('/');
	const hero = page.locator('.hero-media > .hero-art');
	await expect(hero).toHaveClass(/hero-art-night/);
	expect(heroRequests).toHaveLength(1);
	expect(heroRequests[0]).not.toContain('hero-fibonacci-day');

	let releaseImage!: () => void;
	const imageGate = new Promise<void>(resolve => { releaseImage = resolve; });
	await page.route('**/_astro/hero-fibonacci-day*', async route => {
		await imageGate;
		await route.continue();
	});
	await page.getByRole('radio', { name: 'Light' }).click();
	await expect.poll(() => heroRequests.length).toBe(2);
	await expect(hero).toHaveClass(/hero-art-night/);
	expect(await hero.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
	releaseImage();
	await expect(hero).toHaveClass(/hero-art-day/);

	// A stored override must win over the OS without requesting the OS artwork.
	heroRequests.length = 0;
	await page.reload();
	await expect(hero).toHaveClass(/hero-art-day/);
	expect(heroRequests).toHaveLength(1);
	expect(heroRequests[0]).toContain('hero-fibonacci-day');
	await page.locator('.footer-company').getByRole('link', { name: 'About', exact: true }).click();
	await page.locator('.footer-brand').click();
	await expect(hero).toHaveClass(/hero-art-day/);
	await page.getByRole('radio', { name: 'Dark' }).click();
	await expect(hero).toHaveClass(/hero-art-night/);
});

test('event background preloading starts near the section', async ({ page }) => {
	const images: string[] = [];
	page.on('request', request => { if (request.resourceType() === 'image') images.push(request.url()); });
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.goto('/');
	const second = page.locator('[data-event-card]').nth(1);
	const sources = (await second.getAttribute('data-srcset'))!.split(',').map(source => source.trim().split(' ')[0]);
	expect(images.some(url => sources.some(src => url.endsWith(src)))).toBe(false);
	await page.locator('#events').scrollIntoViewIfNeeded();
	await expect.poll(() => images.some(url => sources.some(src => url.endsWith(src)))).toBe(true);
	await second.click();
	await expect.poll(() => page.locator('[data-events-background].is-visible').evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0 && image.currentSrc.includes('aimto-learnathon'))).toBe(true);
});

test('homepage copy points people at communities and the add-community contact flow', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Learn, build and');
	await expect(page.getByRole('heading', { level: 1 })).toContainText('experience Malaysian AI.');
	await expect(page.locator('.hero-card .intro')).toContainText("Discover weekly events with Malaysia's AI Communities");
	await expect(page.locator('.hero-actions .card-link')).toHaveText('View upcoming events');
	await expect(page.locator('.hero-actions .card-link')).toHaveAttribute('href', 'https://luma.com/malaysianai');
	await expect(page.locator('.hero-actions .hero-secondary-link')).toHaveText('Join residency');
	await expect(page.locator('.hero-actions .hero-secondary-link')).toHaveAttribute('href', '/residency');
	await page.locator('#communities').scrollIntoViewIfNeeded();
	await expect(page.getByRole('heading', { level: 2, name: /Discover the AI/ })).toBeVisible();
	await expect(page.locator('#communities').getByRole('link', { name: 'View upcoming events' })).toHaveAttribute('href', 'https://luma.com/malaysianai');
	await expect(page.getByRole('link', { name: 'Add your community' })).toHaveCount(0);
	await page.goto('/contact?subject=' + encodeURIComponent('Add my community to the directory'));
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Add your community');
	await expect(page.locator('#contact-whatsapp')).toHaveAttribute('href', /add%20my%20community/i);
});

test('FAQ accordion opens on the homepage and residency page', async ({ page }) => {
	for (const [path, question, answer] of [
		['/', 'What is Malaysian AI?', 'public community hub'],
		['/residency', 'What is the AI Residency?', 'working home for founders'],
	] as const) {
		await page.goto(path);
		const faq = page.locator('#faq');
		await faq.scrollIntoViewIfNeeded();
		await expect(faq.getByRole('heading', { level: 2, name: 'Questions and Answers' })).toBeVisible();
		const item = faq.locator('details').filter({ hasText: question }).first();
		await expect(item).not.toHaveAttribute('open', '');
		await item.locator('summary').click();
		await expect(item).toHaveAttribute('open', '');
		await expect(item.locator('.faq-answer')).toContainText(answer);
	}
});

test('image dialog contains keyboard focus, closes and survives page navigation', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', error => errors.push(error.message));
	await page.goto('/blog/largest-ai-learnathon');
	const cover = page.getByRole('button', { name: 'View cover image full screen' });
	const dialog = page.getByRole('dialog');
	const close = page.getByRole('button', { name: 'Close full-screen image' });
	await cover.focus();
	await page.keyboard.press('Enter');
	await expect(dialog).toBeVisible();
	await expect(close).toBeFocused();
	for (const key of ['Tab', 'Shift+Tab', 'Tab']) {
		await page.keyboard.press(key);
		// Native dialog may focus the document boundary; background controls must remain unreachable.
		expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest('dialog'))).toBe(true);
	}
	await page.locator('.footer-company').getByRole('link', { name: 'Contact', exact: true }).evaluate((link: HTMLElement) => link.focus());
	expect(await page.locator('.footer-company').getByRole('link', { name: 'Contact', exact: true }).evaluate(link => link === document.activeElement)).toBe(false);
	await page.keyboard.press('Escape');
	await expect(dialog).not.toBeVisible();
	await expect(cover).toBeFocused();
	await expect(page.locator('body')).not.toHaveClass(/has-image-viewer/);
	await cover.click();
	await close.click();
	await expect(cover).toBeFocused();
	await page.getByRole('link', { name: 'Back to all stories' }).click();
	await expect(page).toHaveURL(/\/blog\/?$/);
	await page.getByRole('link', { name: "We did it: Malaysia's largest AI Learn-a-thon" }).click();
	await cover.click();
	await expect(dialog).toBeVisible();
	await page.keyboard.press('Escape');
	const bodyImage = page.locator('.story-body img').first();
	await expect(bodyImage).toHaveAttribute('srcset', /400w.*640w.*960w/);
	await bodyImage.click();
	await expect(page.locator('.image-viewer-image')).toHaveAttribute('src', '/images/blog/largest-ai-learnathon/record-certificate.webp');
	await page.keyboard.press('Escape');
	expect(errors).toEqual([]);
});

const communityDestinations = {
	'AI After Hours KL': 'https://www.aiafterhours.app/',
	'AI HackerDorm': 'https://www.aihackerdorm.com/',
	AISEA: 'https://www.aisea.builders/',
	'AI Salon Kuala Lumpur': 'https://www.meetup.com/ai-salon-kuala-lumpur-chapter/',
	'AI Tinkerers Kuala Lumpur': 'https://kuala-lumpur.aitinkerers.org/',
	'Build Club Kuala Lumpur': 'https://www.buildclub.ai/',
	'Build With AI Malaysia': 'https://buildwithai.my/',
	'Builders & Brews Kuala Lumpur': 'https://www.nebius.cyou/events/builders-and-brews',
	'Cerebras Community Kuala Lumpur': 'https://luma.com/cerebrasmalaysia',
	'Claw Collective': 'https://clawcollective.dev/',
	'CoderPuffs': 'https://coderpuffs.com/',
	'Codex Malaysia Community': 'https://luma.com/CodexMY',
	'Cursor Community Kuala Lumpur': 'https://www.instagram.com/cursor.my/',
	'Developer Kaki': 'https://developerkaki.my/',
	'KrackedDevs': 'https://krackeddevs.com/',
	'Rakan Tutor': 'https://www.rakantutor.org/',
	'Supabase Community Events Kuala Lumpur': 'https://luma.com/supabasekl',
	'Superteam Malaysia': 'https://my.superteam.fun/',
} as const;

const internationalChapterNames = [
	'AI Salon Kuala Lumpur',
	'AI Tinkerers Kuala Lumpur',
	'Build Club Kuala Lumpur',
	'Builders & Brews Kuala Lumpur',
	'Cerebras Community Kuala Lumpur',
	'Codex Malaysia Community',
	'Cursor Community Kuala Lumpur',
	'Supabase Community Events Kuala Lumpur',
	'Superteam Malaysia',
];

test('community filmstrip advances every 6s, accepts side-card clicks, and reduced motion still allows keyboard selection', async ({
	page,
	isMobile,
}) => {
	test.skip(isMobile, 'Filmstrip interaction is checked on desktop');
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.goto('/');
	const stage = page.locator('#community-stage');
	const focusName = page.locator('[data-community-name]');
	const focusLink = page.locator('[data-community-link]');
	await stage.scrollIntoViewIfNeeded();
	await expect(page.locator('[data-community-card]').first()).toHaveAttribute('style', /translate3d/);

	// Keep the pointer off the stage so hover does not pause autoplay.
	await page.mouse.move(8, 8);
	const initialName = await focusName.innerText();
	await expect.poll(async () => focusName.innerText(), { timeout: 7500 }).not.toBe(initialName);
	const afterFirst = await focusName.innerText();
	await page.waitForTimeout(2500);
	expect(await focusName.innerText()).toBe(afterFirst);

	const sideCard = page.locator('[data-community-card][aria-current="false"]').nth(1);
	const sideName = await sideCard.getAttribute('data-name');
	const sideHref = await sideCard.getAttribute('data-href');
	expect(sideName).toBeTruthy();
	expect(sideHref).toBeTruthy();
	const box = await sideCard.boundingBox();
	expect(box).not.toBeNull();
	// Click near the card's outer edge so the scaled center card does not steal the hit.
	await page.mouse.click(box!.x + Math.min(12, box!.width / 5), box!.y + box!.height / 2);
	await expect(focusName).toHaveText(sideName!);
	await expect(focusLink).toHaveText(`Visit ${sideName}`);
	await expect(focusLink).toHaveAttribute('href', sideHref!);

	await page.evaluate(() => {
		const deck = document.querySelector('[data-community-deck]')!;
		deck.setAttribute('data-test-mutations', '0');
		new MutationObserver(records => {
			const count = records.filter(record => record.attributeName === 'style').length;
			if (count) deck.setAttribute('data-test-mutations', String(Number(deck.getAttribute('data-test-mutations')) + count));
		}).observe(deck, { attributes: true, subtree: true, attributeFilter: ['style'] });
	});
	const mutations = () => page.locator('[data-community-deck]').getAttribute('data-test-mutations');
	await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
	await page.waitForTimeout(300);
	const count = await mutations();
	await page.waitForTimeout(300);
	expect(await mutations()).toBe(count);

	await page.emulateMedia({ reducedMotion: 'reduce' });
	await stage.scrollIntoViewIfNeeded();
	await stage.focus();
	await page.keyboard.press('ArrowRight');
	await expect(focusName).not.toHaveText(sideName!);
	const keyboardName = await focusName.innerText();
	const keyboardHref = await page.locator('[data-community-card][aria-current="true"]').getAttribute('data-href');
	await expect(focusLink).toHaveText(`Visit ${keyboardName}`);
	await expect(focusLink).toHaveAttribute('href', keyboardHref!);
	await page.waitForTimeout(100);
	const reducedCount = await mutations();
	await page.waitForTimeout(300);
	expect(await mutations()).toBe(reducedCount);
});

test('community directory lists every partner without overflowing', async ({ page }) => {
	await page.goto('/');
	const section = page.locator('#communities');
	await section.scrollIntoViewIfNeeded();
	const cards = section.locator('[data-community-card]');
	await expect(cards).toHaveCount(18);
	for (const [name, href] of Object.entries(communityDestinations)) {
		await expect(section.locator(`[data-community-card][data-name="${name}"]`)).toHaveAttribute('data-href', href);
	}
	for (const name of internationalChapterNames) {
		await expect(section.locator(`[data-community-card][data-name="${name}"]`)).toBeAttached();
	}
	await expect(section.locator('[data-community-card][data-name="AI SEA"]')).toHaveCount(0);
	await expect(section.locator('[data-community-card][data-name="Malaysian.AI"]')).toHaveCount(0);
	await expect(cards.locator('img')).toHaveCount(18);
	await expect.poll(() => cards.locator('img').evaluateAll(images => images.every(image => {
		const logo = image as HTMLImageElement;
		return logo.complete && logo.naturalWidth > 0 && logo.naturalHeight > 0;
	}))).toBe(true);
	await expect(section.locator('[data-community-name]')).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test('event autoplay advances over the background and resumes after card interaction', async ({ page, isMobile }) => {
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.goto('/');
	const section = page.locator('#events');
	await section.scrollIntoViewIfNeeded();
	const box = await section.boundingBox();
	expect(box).not.toBeNull();
	await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
	const title = page.locator('[data-event-title]');
	await expect(title).toHaveText('AIMTO Learnathon', { timeout: 6500 });
	const thirdCard = page.locator('[data-event-card]').nth(2);
	if (isMobile) {
		await thirdCard.tap();
		await expect(title).toHaveText('Anthropic × Cursor Hackathon Malaysia');
		// The pointer can remain over a card after the carousel moves, which pauses autoplay.
		await page.mouse.move(8, 8);
		await expect(title).toHaveText('Workshops', { timeout: 6500 });
	} else {
		await thirdCard.hover();
		const pausedTitle = await title.textContent();
		await page.waitForTimeout(4300);
		await expect(title).toHaveText(pausedTitle!);
		// Hovering a transformed card can scroll it into view. The earlier
		// section coordinates may now hit another card, keeping autoplay paused.
		await page.mouse.move(8, 8);
		await expect(page.locator('[data-event-card]:hover')).toHaveCount(0);
		await expect(title).not.toHaveText(pausedTitle!, { timeout: 6500 });
		await thirdCard.focus();
		const focusedTitle = await title.textContent();
		await page.waitForTimeout(4300);
		await expect(title).toHaveText(focusedTitle!);
		await page.getByRole('link', { name: 'See the event calendar' }).focus();
		await expect(title).not.toHaveText(focusedTitle!, { timeout: 6500 });
	}
});

test('events frame cutouts hug the title, calendar CTA, and selected event', async ({ page, isMobile }) => {
	test.skip(isMobile, 'Desktop SVG frame only');
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/');
	const section = page.locator('#events');
	await section.scrollIntoViewIfNeeded();
	await expect(section).toHaveClass(/is-in-view/);
	await expect.poll(async () => section.locator('.events-outline').getAttribute('data-header-bottom')).toBeTruthy();

	const geometry = await page.evaluate(() => {
		const root = document.querySelector('#events')!;
		const visual = root.querySelector('.events-visual')!.getBoundingClientRect();
		const headerEl = root.querySelector<HTMLElement>('.events-header')!;
		const selectedEl = root.querySelector<HTMLElement>('.events-selected')!;
		const button = root.querySelector('.events-calendar-link')!.getBoundingClientRect();
		const svg = root.querySelector<SVGSVGElement>('.events-outline')!;
		const shiftOf = (element: HTMLElement) => {
			const transform = getComputedStyle(element).transform;
			if (!transform || transform === 'none') return { x: 0, y: 0 };
			const matrix = new DOMMatrixReadOnly(transform);
			return { x: matrix.m41, y: matrix.m42 };
		};
		const layout = (element: HTMLElement) => {
			const box = element.getBoundingClientRect();
			const shift = shiftOf(element);
			return {
				right: box.right - visual.left - shift.x,
				bottom: box.bottom - visual.top - shift.y,
			};
		};
		const header = layout(headerEl);
		const selected = layout(selectedEl);
		const headerShift = shiftOf(headerEl);
		return {
			headerBottom: header.bottom,
			headerRight: header.right,
			buttonBottom: button.bottom - visual.top - headerShift.y,
			selectedBottom: selected.bottom,
			selectedLeft: selectedEl.getBoundingClientRect().left - visual.left,
			pocketHeaderBottom: Number(svg.dataset.headerBottom),
			pocketHeaderRight: Number(svg.dataset.headerRight),
			pocketSelectedBottom: Number(svg.dataset.selectedBottom),
			pocketSelectedLeft: Number(svg.dataset.selectedLeft),
			clipPath: getComputedStyle(root.querySelector('.events-background')!).clipPath,
		};
	});
	expect(geometry.clipPath).toMatch(/path\(/i);
	expect(geometry.pocketHeaderBottom).toBeGreaterThanOrEqual(geometry.buttonBottom - 1);
	expect(Math.abs(geometry.pocketHeaderBottom - geometry.headerBottom)).toBeLessThan(2);
	expect(Math.abs(geometry.pocketHeaderRight - geometry.headerRight)).toBeLessThan(2);
	expect(Math.abs(geometry.pocketSelectedBottom - geometry.selectedBottom)).toBeLessThan(2);
	expect(Math.abs(geometry.pocketSelectedLeft - geometry.selectedLeft)).toBeLessThan(2);

	await page.locator('[data-event-card]').nth(2).click();
	await expect(page.locator('[data-event-title]')).toHaveText('Anthropic × Cursor Hackathon Malaysia');
	await expect.poll(async () => page.evaluate(() => {
		const root = document.querySelector('#events')!;
		const selected = root.querySelector('.events-selected')!.getBoundingClientRect();
		const visual = root.querySelector('.events-visual')!.getBoundingClientRect();
		const svg = root.querySelector<SVGSVGElement>('.events-outline')!;
		return Math.abs(Number(svg.dataset.selectedBottom) - (selected.bottom - visual.top));
	})).toBeLessThan(2);
});

test('events title cutout does not jump when the entrance motion finishes', async ({ page, isMobile }) => {
	test.skip(isMobile, 'Desktop SVG frame only');
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.goto('/');
	const section = page.locator('#events');
	await section.evaluate(node => node.scrollIntoView({ block: 'start', behavior: 'instant' }));
	await expect(section).toHaveClass(/is-in-view/);
	const measure = () => page.evaluate(() => {
		const header = document.querySelector<HTMLElement>('.events-header')!;
		const visual = document.querySelector('.events-visual')!;
		const svg = document.querySelector<SVGSVGElement>('.events-outline')!;
		const box = header.getBoundingClientRect();
		const origin = visual.getBoundingClientRect();
		const transform = getComputedStyle(header).transform;
		const shiftY = transform && transform !== 'none' ? new DOMMatrixReadOnly(transform).m42 : 0;
		return {
			pocket: Number(svg.dataset.headerBottom),
			restBottom: box.bottom - origin.top - shiftY,
			shiftY,
		};
	});
	await expect.poll(async () => (await measure()).pocket).toBeGreaterThan(0);
	const duringMotion = await measure();
	expect(Math.abs(duringMotion.pocket - duringMotion.restBottom)).toBeLessThan(2);
	await expect.poll(async () => (await measure()).shiftY).toBe(0);
	const afterMotion = await measure();
	expect(afterMotion.pocket).toBe(duringMotion.pocket);
	expect(Math.abs(afterMotion.pocket - afterMotion.restBottom)).toBeLessThan(2);
});

test('reduced motion disables event and testimonial autoplay', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/');
	await page.locator('#events').scrollIntoViewIfNeeded();
	const title = page.locator('[data-event-title]');
	await expect(title).toHaveText('Show & Tell with the Supabase CEO');
	await page.waitForTimeout(4300);
	await expect(title).toHaveText('Show & Tell with the Supabase CEO');
	await page.locator('[data-event-card]').nth(1).click();
	await expect(title).toHaveText('AIMTO Learnathon');
	const deck = page.locator('[data-voices-deck]');
	await deck.scrollIntoViewIfNeeded();
	const front = page.locator('[data-voice-card][data-pos="0"]');
	await expect(front).toContainText('Workshop attendee');
	await page.mouse.move(0, 0);
	await page.waitForTimeout(5600);
	await expect(front).toContainText('Workshop attendee');
	await deck.focus();
	await page.keyboard.press('Enter');
	await expect(front).toContainText('Community member');
});

test('podcast card titles drop a trailing show name', () => {
	expect(displayTitle('Inside Malaysia\'s Biggest AI Learn-A-Thon | Malaysian AI Podcast')).toBe('Inside Malaysia\'s Biggest AI Learn-A-Thon');
	expect(displayTitle('A conversation - Malaysian.ai Podcast')).toBe('A conversation');
	expect(displayTitle('A conversation — the Malaysian AI')).toBe('A conversation');
	expect(displayTitle('Is the dream of building Malaysia’s AI scene too far fetched?')).toBe('Is the dream of building Malaysia’s AI scene too far fetched?');
});

test('podcast lists episodes behind a click-to-play player and the homepage links to them', async ({ page }) => {
	const episodeSlugs: Record<string, string> = {
		LZLV5uvrsuQ: 'how-to-win-a-hackathon',
		_QhWfpW1c6o: 'joseph-chin',
		'0Mw1esXX1yo': 'isaac-tan',
		'Bj-8pQvkLa4': 'the-era-of-agents',
		BAs18i68zvc: 'how-cleve-got-funded',
		OYqACwQJY9w: 'ai-learn-a-thon',
		tWTAF6PK4hM: 'malaysias-ai-scene',
		NMNndtAwYdc: 'level-1-to-level-5',
	};
	const episodes = cachedEpisodes as PodcastEpisode[];
	const numbers = episodeNumbers(episodes);
	await page.goto('/podcast');
	const lede = page.locator('.lede');
	await expect(lede).toHaveText('Conversations with the people building Malaysia’s AI scene. New episodes every Saturday at 6pm KL.');
	await expect(lede).not.toContainText(/\b(deploy|feed|RSS|cache|Wednesday)\b/i);
	const subscribe = page.getByRole('navigation', { name: 'Subscribe' });
	await expect(subscribe.getByRole('link', { name: 'YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/channel/UCgshDGIYMQd7Yvk1ZhML4zw');
	await expect(subscribe.getByRole('link', { name: 'Spotify' })).toHaveAttribute('href', 'https://open.spotify.com/show/7uE9K5hkF7ymBFaMx5ReXL');
	await expect(subscribe.getByRole('link', { name: 'Apple Podcasts' })).toHaveAttribute('href', 'https://podcasts.apple.com/us/podcast/the-malaysian-ai-podcast/id6824252077');
	await expect(page.locator('.page-heading .eyebrow')).toHaveCount(0);
	await expect(page.locator('.hosts')).toHaveCount(0);
	await expect(page.getByText('Hosted by')).toHaveCount(0);
	await expect(page.locator('iframe')).toHaveCount(0);
	const articles = page.locator('article[id^="episode-"]');
	await expect(articles).toHaveCount(episodes.length);
	for (const [index, episode] of episodes.entries()) {
		const article = articles.nth(index);
		await expect(article).toHaveAttribute('id', `episode-${episode.id}`);
		await expect(article.getByRole('heading', { level: 2 })).toHaveText(displayTitle(episode.title));
	}
	await expect(page.locator('.show')).not.toContainText('| Malaysian AI Podcast');
	await expect(page.getByRole('heading', { name: 'I Thought AI Would End My Career. Then I Built An AI App To 160,000 Users', exact: true })).toBeVisible();
	const joseph = page.locator('#episode-_QhWfpW1c6o');
	await expect(joseph.locator('.meta')).toContainText('Episode 6');
	await expect(joseph).toContainText('Joseph Chin');
	await expect(joseph.getByRole('link', { name: 'I Thought AI Would End My Career. Then I Built An AI App To 160,000 Users' })).toHaveAttribute('href', '/podcast/joseph-chin');
	const isaac = page.locator('#episode-0Mw1esXX1yo');
	await expect(isaac).toContainText('Isaac Tan');
	const agents = page.locator('#episode-Bj-8pQvkLa4');
	await expect(agents.locator('.guest')).toHaveCount(0);
	const ama = page.locator('#episode-NMNndtAwYdc');
	await expect(ama.locator('.meta')).not.toContainText('Episode');
	await expect(ama).toContainText('Khailee Ng');
	const structured = await page.locator('script[type="application/ld+json"]').evaluateAll(scripts =>
		scripts.map(script => JSON.parse(script.textContent || '{}')),
	);
	const series = structured.find(entry => entry['@type'] === 'PodcastSeries');
	expect(series?.episode).toHaveLength(episodes.length);
	expect(series.description).toContain('every Saturday at 6pm KL');
	expect(series.webFeed).toBe('https://anchor.fm/s/e96c1f94/podcast/rss');
	const josephEpisode = series.episode.find((episode: { name?: string }) => episode.name?.includes('160,000'));
	expect(josephEpisode?.['@type']).toBe('PodcastEpisode');
	expect(josephEpisode?.episodeNumber).toBe(6);
	expect(josephEpisode?.url).toBe('https://www.malaysian.ai/podcast/joseph-chin');
	await expect(page.locator('.footer-link-group').getByRole('link', { name: 'Podcast' })).toHaveAttribute('href', '/podcast');

	await page.goto('/podcast/joseph-chin');
	await expect(page.getByRole('heading', { level: 1, name: 'I Thought AI Would End My Career. Then I Built An AI App To 160,000 Users' })).toBeVisible();
	await expect(page.locator('.meta')).toContainText('Episode 6');
	await expect(page.locator('.guest')).toHaveText('Joseph Chin');
	await expect(page.getByRole('heading', { name: 'In this episode we discuss' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Quitting After GPT-3' })).toHaveCount(0);
	await expect(page.locator('.chapters')).toContainText('Quitting After GPT-3');
	await expect(page.locator('.listen').getByRole('link', { name: 'Spotify' })).toHaveAttribute('href', 'https://open.spotify.com/episode/7qX8DTIfY1m2tjnPXDoEZK');
	await expect(page.locator('.listen').getByRole('link', { name: 'Apple Podcasts' })).toHaveCount(0);
	await expect(page.getByRole('heading', { name: 'Transcript' })).toHaveCount(0);
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://www.malaysian.ai/podcast/joseph-chin');
	await expect(page.locator('iframe')).toHaveCount(0);
	await page.locator('.yt-facade').click();
	await expect(page.locator('.player iframe')).toHaveAttribute('src', /youtube-nocookie\.com\/embed\/_QhWfpW1c6o\?autoplay=1/);

	await page.goto('/podcast/isaac-tan');
	await expect(page.locator('.listen').getByRole('link', { name: 'Spotify' })).toHaveAttribute('href', 'https://open.spotify.com/episode/34t0Xi7pJKXxKt8WoZzFU0');
	await expect(page.locator('.listen').getByRole('link', { name: 'Apple Podcasts' })).toHaveAttribute('href', 'https://podcasts.apple.com/us/podcast/the-malaysian-ai-podcast/id6824252077?i=1000797928202');
	await page.goto('/podcast/the-era-of-agents');
	await expect(page.locator('.listen').getByRole('link', { name: 'Apple Podcasts' })).toHaveAttribute('href', 'https://podcasts.apple.com/us/podcast/the-malaysian-ai-podcast/id6824252077?i=1000797595119');
	await page.goto('/podcast/how-cleve-got-funded');
	await expect(page.locator('.listen').getByRole('link', { name: 'Apple Podcasts' })).toHaveAttribute('href', 'https://podcasts.apple.com/us/podcast/the-malaysian-ai-podcast/id6824252077?i=1000796940907');

	await page.goto('/');
	const strip = page.locator('#podcast');
	await expect(strip.getByRole('heading', { name: 'Latest episodes' })).toBeVisible();
	await expect(strip.locator('.show-links')).toHaveText('Listen on Spotify and Apple Podcasts');
	await expect(strip.getByRole('link', { name: 'Spotify' })).toHaveAttribute('href', 'https://open.spotify.com/show/7uE9K5hkF7ymBFaMx5ReXL');
	await expect(strip.getByRole('link', { name: 'Apple Podcasts' })).toHaveAttribute('href', 'https://podcasts.apple.com/us/podcast/the-malaysian-ai-podcast/id6824252077');
	await expect(strip.locator('.eyebrow')).toHaveCount(0);
	await expect(strip.locator('.hosts')).toHaveCount(0);
	await expect(strip.getByText('Hosted by')).toHaveCount(0);
	await expect(strip.getByRole('link', { name: /All episodes/ })).toHaveAttribute('href', '/podcast');
	const cards = strip.locator('a.episode-card');
	await expect(cards).toHaveCount(3);
	for (const [index, episode] of episodes.slice(0, 3).entries()) {
		await expect(cards.nth(index)).toContainText(displayTitle(episode.title));
		await expect(cards.nth(index)).toContainText(`Episode ${numbers.get(episode.id)}`);
		// New uploads from the live feed have no story page yet and link to their place on /podcast.
		const slug = episodeSlugs[episode.id];
		await expect(cards.nth(index)).toHaveAttribute('href', slug ? `/podcast/${slug}` : `/podcast#episode-${episode.id}`);
	}
	await expect(strip).not.toContainText('| Malaysian AI Podcast');
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test('mobile navigation closes on Escape and after selecting a destination', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'Mobile menu only');
	await page.goto('/');
	const menu = page.locator('.mobile-navigation');
	const dialog = menu.getByRole('dialog', { name: 'Menu' });
	const toggle = menu.getByRole('button', { name: 'Open menu' });
	const brand = page.locator('.hero-header .brand-mark');
	const toggleBox = await toggle.boundingBox();
	const brandBox = await brand.boundingBox();
	expect(toggleBox).not.toBeNull();
	expect(brandBox).not.toBeNull();
	expect(toggleBox!.x).toBeLessThan(brandBox!.x);
	await expect(page.locator('.nav-cta')).toHaveText('Find an event');
	await expect(page.locator('.nav-cta')).toHaveAttribute('href', 'https://luma.com/malaysianai');
	await toggle.click();
	await expect(dialog).toBeVisible();
	await expect(dialog.getByRole('link', { name: 'Find an event' })).toHaveAttribute('href', 'https://luma.com/malaysianai');
	await expect(dialog.getByRole('link', { name: 'Join residency' })).toHaveAttribute('href', '/residency');
	await page.keyboard.press('Escape');
	await expect(dialog).not.toBeVisible();
	await toggle.click();
	await dialog.getByRole('link', { name: 'Stories' }).click();
	await expect(page).toHaveURL(/\/blog\/?$/);
	await expect(dialog).not.toBeVisible();
});

test('homepage brand mark is visible on mobile', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'Mobile logo layout only');
	await page.goto('/');
	const mark = page.locator('.hero-header .brand-mark img:visible');
	await expect(mark).toBeVisible();
	expect(await mark.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
	const box = await mark.boundingBox();
	expect(box?.width).toBeGreaterThan(24);
	expect(box?.height).toBeGreaterThan(24);
});

test('mobile hero photo fills the first screen with the card below it', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'Mobile hero frame only');
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/');
	const geometry = await page.evaluate(() => {
		const media = document.querySelector<HTMLElement>('.hero-media');
		const frame = document.querySelector<HTMLElement>('.hero-mobile-frame');
		const card = document.querySelector<HTMLElement>('.hero-card');
		const outline = document.querySelector<HTMLElement>('.hero-outline');
		if (!media || !frame || !card || !outline) return null;
		const mediaBox = media.getBoundingClientRect();
		const frameBox = frame.getBoundingClientRect();
		const cardBox = card.getBoundingClientRect();
		return {
			frameHidden: frame.hidden,
			outlineDisplay: getComputedStyle(outline).display,
			clipPath: getComputedStyle(media).clipPath,
			frameBottom: frameBox.bottom,
			mediaBottom: mediaBox.bottom,
			cardTop: cardBox.top,
			viewport: window.innerHeight,
			frameTop: frameBox.top,
			mediaLeft: mediaBox.left,
			frameLeft: frameBox.left,
			frameRight: frameBox.right,
			mediaRight: mediaBox.right,
		};
	});
	expect(geometry).not.toBeNull();
	expect(geometry!.frameHidden).toBe(false);
	expect(geometry!.outlineDisplay).toBe('none');
	expect(geometry!.clipPath).toMatch(/inset\(/i);
	expect(Math.abs(geometry!.frameBottom - geometry!.mediaBottom)).toBeLessThan(1.5);
	expect(geometry!.frameBottom).toBeLessThanOrEqual(geometry!.viewport);
	expect(geometry!.cardTop).toBeGreaterThanOrEqual(geometry!.frameBottom);
	expect(Math.abs(geometry!.frameLeft - geometry!.mediaLeft)).toBeLessThan(1.5);
	expect(Math.abs(geometry!.frameRight - geometry!.mediaRight)).toBeLessThan(1.5);
});

test('brand page lists logos with descriptive alt text and footer links GitHub', async ({ page }) => {
	await page.goto('/brand');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Brand');
	await expect(page.getByRole('heading', { level: 2, name: 'Logos' })).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Colours' })).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Typography' })).toBeVisible();
	const logo = page.getByRole('img', { name: /Malaysian AI square logo mark/i }).first();
	await expect(logo).toBeVisible();
	await expect(page.getByRole('link', { name: /PNG 512/i }).first()).toHaveAttribute('href', /\/brand\/malaysian-ai-mark/);
	await expect(page.getByRole('link', { name: /SVG/i }).first()).toHaveAttribute('href', /\.svg$/);

	const logoImages = page.locator('#logos img');
	const imageCount = await logoImages.count();
	expect(imageCount).toBeGreaterThan(8);
	const alts = await logoImages.evaluateAll((images) =>
		images.map((image) => ({
			src: image.getAttribute('src'),
			alt: image.getAttribute('alt'),
		})),
	);
	for (const { src, alt } of alts) {
		expect(src, 'logo image needs a src').toBeTruthy();
		expect(alt?.trim().length, `${src} needs non-empty alt for Google Images`).toBeGreaterThan(12);
		expect(alt, `${src} alt should name the brand`).toMatch(/Malaysian AI|malaysian\.ai/i);
	}
	const uniqueAlts = new Set(alts.map((entry) => entry.alt));
	expect(uniqueAlts.size, 'each brand image should have a unique alt').toBe(alts.length);

	const github = page.locator('.footer-company').getByRole('link', { name: 'GitHub', exact: true });
	await expect(github).toHaveAttribute('href', 'https://github.com/ashvinpraveen/malaysianai');
	await expect(page.locator('.footer-company')).toContainText('Open source');
});

test('theme toggle follows the system scheme and can lock light or dark', async ({ page, isMobile }) => {
	const darkHeading = isMobile ? 'rgb(244, 247, 252)' : 'rgb(255, 253, 246)';
	const lightHeading = isMobile ? 'rgb(12, 34, 33)' : 'rgb(16, 43, 42)';
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.goto('/');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'system');
	await expect(page.locator('.hero-card')).toHaveCSS('background-color', 'rgb(6, 9, 15)');
	await expect(page.locator('.hero-card h1')).toHaveCSS('color', darkHeading);
	await expect(page.locator('.hero-header .brand-panel')).toHaveCSS('background-color', 'rgb(6, 9, 15)');
	await expect(page.getByRole('radio', { name: 'System' })).toHaveAttribute('aria-checked', 'true');
	await expect(page.locator('.hero-cta-panel').getByRole('radio')).toHaveCount(0);
	await page.getByRole('radio', { name: 'Light' }).click();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(239, 232, 216)');
	await expect(page.locator('.hero-card')).toHaveCSS('background-color', 'rgb(244, 239, 230)');
	await expect(page.locator('.hero-card h1')).toHaveCSS('color', lightHeading);
	await expect(page.locator('.hero-header .brand-panel')).toHaveCSS('background-color', 'rgb(244, 239, 230)');
	expect(await page.evaluate(() => localStorage.getItem('malaysianai-theme'))).toBe('light');
	await page.locator('.footer-company').getByRole('link', { name: 'About', exact: true }).click();
	await expect(page).toHaveURL(/\/about\/?$/);
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	// About opts out of the neutral palette and uses the standard light background.
	await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(239, 232, 216)');
	await page.getByRole('radio', { name: 'Dark' }).click();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	await page.getByRole('radio', { name: 'System' }).click();
	await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'system');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('Tizen follows the system scheme and can lock dark cutouts', async ({ browser, isMobile }) => {
	const darkHeading = isMobile ? 'rgb(244, 247, 252)' : 'rgb(255, 253, 246)';
	const lightHeading = isMobile ? 'rgb(12, 34, 33)' : 'rgb(16, 43, 42)';
	const context = await browser.newContext({
		...test.info().project.use,
		colorScheme: 'light',
		userAgent: 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 5.5) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/5.4 Chrome/69.0.3497.106 TV Safari/537.36',
	});
	const page = await context.newPage();
	await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
	await page.goto('/');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	await expect(page.locator('.hero-card')).toHaveCSS('background-color', 'rgb(244, 239, 230)');
	await expect(page.locator('.hero-card h1')).toHaveCSS('color', lightHeading);
	await page.getByRole('radio', { name: 'Dark' }).click();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	await expect(page.locator('.hero-card')).toHaveCSS('background-color', 'rgb(6, 9, 15)');
	await expect(page.locator('.hero-card h1')).toHaveCSS('color', darkHeading);
	await context.close();
});

test('announcement banner is hidden while applications are closed', async ({ page }) => {
	for (const path of ['/', '/residency', '/about']) {
		await page.goto(path);
		await expect(page.getByRole('region', { name: 'Announcement' })).toHaveCount(0);
	}
});

test('residency show and tell points at Luma with clear section headings', async ({ page }) => {
	await page.goto('/residency');
	const visit = page.locator('.residency-visit');
	const teams = page.locator('.resident-teams');
	await expect(visit.getByRole('heading', { level: 2, name: 'Come on a Thursday' })).toBeVisible();
	await expect(teams.getByRole('heading', { level: 2, name: 'Resident teams' })).toBeVisible();
	await expect(visit.getByRole('link', { name: /Join a Thursday Show & Tell/i })).toHaveAttribute(
		'href',
		'https://luma.com/malaysianai',
	);
	const sizes = await page.evaluate(() => {
		const visitTitle = document.querySelector('.residency-visit h2');
		const teamsTitle = document.querySelector('.resident-teams h2');
		if (!visitTitle || !teamsTitle) return null;
		return {
			visit: Number.parseFloat(getComputedStyle(visitTitle).fontSize),
			teams: Number.parseFloat(getComputedStyle(teamsTitle).fontSize),
		};
	});
	expect(sizes).not.toBeNull();
	expect(sizes!.visit).toBeGreaterThanOrEqual(18);
	expect(sizes!.teams).toBeGreaterThanOrEqual(18);
});

test('accountability page explains the stakes and converts planks to push-ups', async ({ page }) => {
	await page.goto('/residency');
	await page.locator('.residency-visit').getByRole('link', { name: /keep each other accountable/i }).click();
	await expect(page).toHaveURL(/\/residency\/accountability$/);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Accountability Mondays');
	await expect(page.locator('.stake-card')).toHaveCount(2);
	await expect(page.locator('.stack-cell')).toHaveCount(10);

	const calculator = page.locator('[data-plank-calculator]');
	const pushUps = calculator.locator('[data-out="pushups"]');
	await expect(calculator.locator('[data-out="hold"]')).toHaveText('2 min 20 s');
	await expect(pushUps).toHaveText('50');
	await calculator.getByRole('button', { name: '10 min' }).click();
	await expect(pushUps).toHaveText('201');
	await expect(calculator.getByRole('button', { name: '10 min' })).toHaveAttribute('aria-pressed', 'true');
	await calculator.getByRole('button', { name: 'Best rate' }).click();
	await expect(calculator.locator('[data-out="hold"]')).toHaveText('4 min 32 s');
	await calculator.getByRole('slider', { name: 'Plank hold' }).fill('300');
	await expect(calculator.locator('[data-out="summary"]')).toHaveText('A 5 min plank clears 120 push-ups.');
	await expect(page.locator('.plank-table tbody tr')).toHaveCount(10);
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test('residency2 messaging draft sells the cohort thesis and stays noindex', async ({ page }) => {
	const response = await page.goto('/residency2');
	expect(response?.status()).toBe(200);
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Two months at Malaysian AI');
	await expect(page.getByRole('heading', { level: 2, name: 'Who this is for' })).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Who this is not for' })).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'What residents get' })).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Resident stories' })).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'How applying works' })).toBeVisible();
	await expect(page.locator('#stories')).toContainText('Cleve');
	await expect(page.locator('#stories')).toContainText('Seavoice');
	await expect(page.getByRole('link', { name: 'Apply now' }).first()).toHaveAttribute(
		'href',
		'https://platform.malaysian.ai/application',
	);
	await expect(page.getByRole('link', { name: /Join a Thursday Show & Tell/i })).toHaveAttribute(
		'href',
		'https://luma.com/malaysianai',
	);
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
	await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
	await expect(page.locator('#residency2-faq')).toContainText('Eight weeks, full-time and in person');
});

test('residency dates follow platform settings in KL time', async ({ page }) => {
  await page.route('https://hushed-schnauzer-311.convex.cloud/api/query', route => route.fulfill({ json: { status: 'success', value: [{ number: 2, current: true, opensAt: 0, closesAt: Date.parse('2027-01-15T23:59:00+08:00'), enabled: true, residencyStart: '', residencyEnd: '' }] } }));
  await page.goto('/residency');
  await expect(page.locator('[data-intake-text="deadline"]')).toHaveText('15 January 2027 at 11:59 PM MYT');
  await expect(page.locator('[data-intake-text="status"]')).toHaveText('Cohort 2 applications are open');
  await expect(page.locator('[data-intake-apply]')).toHaveAttribute('href', 'https://platform.malaysian.ai/application?cohort=2');
  await expect(page.locator('[data-intake-text="term"]').first()).toHaveText('Residency dates to be announced');
});

test('a closed platform intake is not advertised as open', async ({ page }) => {
  await page.route('https://hushed-schnauzer-311.convex.cloud/api/query', route => route.fulfill({ json: { status: 'success', value: [{ number: 2, current: true, opensAt: 0, closesAt: 1, enabled: true, residencyStart: '', residencyEnd: '' }] } }));
  await page.goto('/residency');
  await expect(page.locator('[data-intake-text="status"]')).toHaveText('Cohort 2 applications are closed');
  await expect(page.locator('[data-intake-apply]')).toHaveText('View application');
});
