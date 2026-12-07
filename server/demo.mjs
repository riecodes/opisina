// Made-up sessions for --demo, `npm run dev`, the README shots and the tests. Never real data.

const T0 = Date.UTC(2026, 0, 1);
const BOOT = Date.now();

// Each worker loops through [state, seconds] phases, so the state at any moment
// is a pure function of the clock.
const CAST = [
  {
    name: 'orch',
    title: 'Orchestrator',
    cwd: '~',
    orch: true,
    phases: [['busy', 14], ['idle', 10]],
    prompt: 'status of all sessions',
    reply: 'Six are busy, two are idle. storefront is waiting on you to approve a test run.',
  },
  {
    name: 'storefront',
    title: 'Fix tax rounding at checkout',
    cwd: '~/code/storefront',
    phases: [['busy', 25], ['waiting', 12], ['busy', 10], ['idle', 15]],
    waitingFor: 'approve Bash: npm test',
    prompt: 'totals are off by a cent when the cart has three or more items',
    reply: 'The tax was rounded per line instead of on the subtotal. Fixed in cart/tax.ts, and I added a test for the three-item case.',
  },
  {
    name: 'api',
    title: 'Add rate limits to the public API',
    cwd: '~/code/api',
    phases: [['busy', 40], ['idle', 12]],
    prompt: 'limit anonymous clients to 60 requests a minute',
    reply: 'Added a sliding window limiter keyed by IP. Signed-in clients keep the old limit.',
  },
  {
    name: 'docs',
    title: 'Rewrite the getting started guide',
    cwd: '~/code/docs',
    phases: [['idle', 30], ['busy', 20]],
    prompt: 'make the install steps work on Windows too',
    reply: 'Done. Each step now shows the PowerShell command next to the bash one.',
  },
  {
    name: 'mobile',
    title: 'Dark mode for the settings screen',
    cwd: '~/code/mobile',
    phases: [['waiting', 18], ['busy', 22], ['idle', 8]],
    waitingFor: 'input needed',
    prompt: 'add dark mode to settings',
    reply: 'Should the toggle follow the system theme by default, or start on light?',
  },
  {
    name: 'infra',
    title: 'Move CI to the new runners',
    cwd: '~/code/infra',
    phases: [['busy', 30], ['waiting', 10], ['busy', 15]],
    waitingFor: 'approve plan',
    prompt: 'plan the move, do not change anything yet',
    reply: 'Plan: move the lint job first, watch it for a day, then the test matrix, then deploys.',
  },
  {
    name: 'blog',
    title: 'Draft the v2 launch post',
    cwd: '~/notes/blog',
    phases: [['idle', 45], ['busy', 12]],
    prompt: 'shorter intro, lead with the speedup',
    reply: 'New intro is two sentences and opens with the 3x faster search.',
  },
  {
    name: 'billing',
    title: 'Refund flow for annual plans',
    cwd: '~/code/billing',
    phases: [['busy', 18], ['idle', 20]],
    prompt: 'prorate refunds by unused months',
    reply: 'Refunds now prorate by whole unused months. Partial months are not refunded, which matches the terms page.',
  },
  {
    name: 'search',
    title: 'Speed up the product search index',
    cwd: '~/code/search',
    phases: [['busy', 35], ['idle', 9]],
    prompt: 'the reindex takes 40 minutes, find out why',
    reply: 'Most of the time goes to one unbatched query per product. Batching by 500 brings the reindex to about 4 minutes.',
  },
];

/** @returns {import('../src/types').Session[]} */
export function demoSessions(now = Date.now()) {
  return CAST.map((c, i) => {
    const total = c.phases.reduce((n, [, s]) => n + s, 0) * 1000;
    let t = (now - T0 + i * 7000) % total; // staggered so the desks do not change in step
    let k = 0;
    while (t >= c.phases[k][1] * 1000) t -= c.phases[k++][1] * 1000;
    const state = c.phases[k][0];
    return {
      id: `demo-${i}`,
      name: c.name,
      title: c.title,
      cwd: c.cwd,
      state,
      waitingFor: state === 'waiting' ? c.waitingFor : '',
      since: now - t,
      startedAt: BOOT - (i + 1) * 37 * 60 * 1000,
      prompt: c.prompt,
      reply: c.reply,
      orch: Boolean(c.orch),
    };
  });
}
