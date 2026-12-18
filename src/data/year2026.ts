import { AIMTO_URL } from '../consts';

export interface YearStat {
	id: string;
	figure: string;
	label: string;
	detail: string;
	fullText: string;
	href?: string;
	linkLabel?: string;
	external?: boolean;
}

export interface YearMilestone {
	date: string;
	title: string;
}

export const YEAR_2026_TITLE = 'Malaysian AI in 2026';

export const YEAR_2026_INTRO =
	'In 2026, people across Malaysia came together to learn, build and share what they made with AI. Here is what the year looked like.';

export const year2026Stats: readonly YearStat[] = [
	{
		id: 'record',
		figure: 'Malaysia Book of Records',
		label: 'Largest AI Learn-A-Thon',
		detail: 'set at AI Malaysia Takeover with Ludic Asia and 500 Global',
		fullText: 'Malaysia Book of Records: Largest AI Learn-A-Thon, set at AI Malaysia Takeover with Ludic Asia and 500 Global',
		href: '/blog/largest-ai-learnathon',
		linkLabel: 'Read the Learn-A-Thon story',
	},
	{
		id: 'takeover',
		figure: '3,500+',
		label: 'registered for AI Malaysia Takeover 2026',
		detail: 'held on 11–12 August',
		fullText: '3,500+ registered for AI Malaysia Takeover 2026, held on 11–12 August',
		href: AIMTO_URL,
		linkLabel: 'Visit AI Malaysia Takeover',
		external: true,
	},
	{
		id: 'apps',
		figure: '312',
		label: 'apps built',
		detail: '225 at PIVOT 2026 and 87 at the Learn-A-Thon',
		fullText: '312 apps built: 225 at PIVOT 2026 and 87 at the Learn-A-Thon',
	},
	{
		id: 'events',
		figure: '50+',
		label: 'events',
		detail: 'including 40+ weekly Show & Tells',
		fullText: '50+ events, including 40+ weekly Show & Tells',
		href: '/show-and-tell',
		linkLabel: 'Explore Show & Tell',
	},
	{
		id: 'demos',
		figure: '120+',
		label: 'demos by 70+ builders',
		detail: 'at Show & Tell, October to December',
		fullText: '120+ demos by 70+ builders at Show & Tell, October to December',
		href: '/show-and-tell',
		linkLabel: 'Read Show & Tell recaps',
	},
	{
		id: 'podcast',
		figure: '10',
		label: 'podcast episodes',
		detail: 'with 9 guests',
		fullText: '10 podcast episodes with 9 guests',
		href: '/podcast',
		linkLabel: 'Listen to the podcast',
	},
	{
		id: 'views',
		figure: '250K+',
		label: 'views',
		detail: 'of our stories, demos and podcast',
		fullText: '250K+ views of our stories, demos and podcast',
		href: '/blog',
		linkLabel: 'Browse stories',
	},
];

export const year2026Milestones: readonly YearMilestone[] = [
	{ date: '26 Feb', title: 'AMA with Khailee Ng' },
	{ date: '11 May', title: 'OpenAI Founder Dialogue' },
	{ date: '15 May', title: 'Show & Tell with Tan Sri Nazir Razak' },
	{ date: '16 Jul', title: 'OpenAI Build Week Meetup' },
	{ date: '11 Aug', title: "Supabase's First Move" },
	{ date: '11–12 Aug', title: 'AI Malaysia Takeover' },
	{ date: '17 Nov', title: 'PIVOT 2026: Build with AI' },
];

export const YEAR_2026_WEEKLY_NOTE = {
	cadence: 'Every Thursday',
	detail: 'Show & Tell, all year round',
} as const;
