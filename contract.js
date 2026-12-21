// Freelance Contract Generator (2026) — pure, deterministic, 100% client-side.
// Produces a plain-English services agreement from form options. Not legal advice.

export const CURRENCIES = {
  USD: { symbol: '$', decimals: 2 },
  EUR: { symbol: '€', decimals: 2 },
  GBP: { symbol: '£', decimals: 2 },
  CAD: { symbol: 'CA$', decimals: 2 },
  AUD: { symbol: 'A$', decimals: 2 },
  TWD: { symbol: 'NT$', decimals: 0 },
  JPY: { symbol: '¥', decimals: 0 }
};

export const PROTECTIONS = [
  { key: 'deposit', label: 'Upfront deposit before work starts' },
  { key: 'lateFee', label: 'Late fee + right to pause work' },
  { key: 'revisionCap', label: 'Capped revision rounds' },
  { key: 'changeOrders', label: 'Written change orders for extra scope' },
  { key: 'killFee', label: 'Cancellation (kill) fee' },
  { key: 'ipOnPayment', label: 'IP transfers only after full payment' }
];

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function clampPct(v) {
  return Math.min(Math.max(num(v), 0), 100);
}

function clean(v, fallback) {
  const s = String(v ?? '').replace(/\s+/g, ' ').trim();
  return s || fallback;
}

export function formatMoney(amount, currency = 'USD') {
  const cfg = CURRENCIES[currency] || CURRENCIES.USD;
  const fixed = num(amount).toLocaleString('en-US', {
    minimumFractionDigits: cfg.decimals,
    maximumFractionDigits: cfg.decimals
  });
  return `${cfg.symbol}${fixed}`;
}

export function computeSchedule({ totalFee = 0, depositPct = 50, currency = 'USD' } = {}) {
  const cfg = CURRENCIES[currency] || CURRENCIES.USD;
  const factor = 10 ** cfg.decimals;
  const total = Math.round(num(totalFee) * factor) / factor;
  const deposit = Math.round(total * (clampPct(depositPct) / 100) * factor) / factor;
  const balance = Math.round((total - deposit) * factor) / factor;
  return { total, deposit, balance };
}

export function protectionScore(opts = {}) {
  const enabled = {
    deposit: clampPct(opts.depositPct) > 0,
    lateFee: num(opts.lateFeePct) > 0,
    revisionCap: num(opts.revisionRounds) > 0,
    changeOrders: opts.changeOrders !== false,
    killFee: clampPct(opts.killFeePct) > 0,
    ipOnPayment: opts.ipOnPayment !== false
  };
  const missing = PROTECTIONS.filter((p) => !enabled[p.key]).map((p) => p.label);
  return { score: PROTECTIONS.length - missing.length, max: PROTECTIONS.length, missing };
}

export function splitList(text) {
  return String(text ?? '')
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, '').trim())
    .filter(Boolean);
}

export function buildContract(opts = {}) {
  const currency = CURRENCIES[opts.currency] ? opts.currency : 'USD';
  const freelancer = clean(opts.freelancerName, '[Freelancer Name]');
  const client = clean(opts.clientName, '[Client Name]');
  const project = clean(opts.projectName, '[Project Name]');
  const startDate = clean(opts.startDate, '[Start Date]');
  const endDate = clean(opts.endDate, '[Target Delivery Date]');
  const law = clean(opts.governingLaw, '[State / Country]');
  const scope = splitList(opts.scope);
  const exclusions = splitList(opts.exclusions);
  const depositPct = clampPct(opts.depositPct ?? 50);
  const netDays = num(opts.netDays, 15);
  const lateFeePct = num(opts.lateFeePct, 1.5);
  const revisionRounds = Math.floor(num(opts.revisionRounds, 2));
  const hourlyRate = num(opts.hourlyRate, 0);
  const killFeePct = clampPct(opts.killFeePct ?? 25);
  const ipOnPayment = opts.ipOnPayment !== false;
  const changeOrders = opts.changeOrders !== false;
  const sched = computeSchedule({ totalFee: opts.totalFee, depositPct, currency });
  const m = (a) => formatMoney(a, currency);

  const sections = [];

  sections.push({
    heading: '1. Parties & Project',
    body: [
      `This Services Agreement ("Agreement") is between ${client} ("Client") and ${freelancer} ("Freelancer") for the project "${project}".`,
      `Work begins on ${startDate} with a target delivery date of ${endDate}.`
    ]
  });

  const scopeBody = ['Freelancer will deliver the following:'];
  (scope.length ? scope : ['[List each deliverable on its own line]']).forEach((s) => scopeBody.push(`- ${s}`));
  if (exclusions.length) {
    scopeBody.push('The following are NOT included in this Agreement:');
    exclusions.forEach((s) => scopeBody.push(`- ${s}`));
  }
  sections.push({ heading: '2. Scope of Work', body: scopeBody });

  if (changeOrders) {
    const rateLine = hourlyRate > 0 ? ` Additional work is billed at ${m(hourlyRate)} per hour unless a fixed price is agreed.` : '';
    sections.push({
      heading: '3. Changes to Scope',
      body: [
        `Any work outside Section 2 requires a written change order (email is fine) confirming the added cost and timeline before work starts.${rateLine}`
      ]
    });
  }

  const payBody = [`The total project fee is ${m(sched.total)} (${currency}).`];
  if (depositPct > 0) {
    payBody.push(
      `A ${depositPct}% deposit of ${m(sched.deposit)} is due before work begins and reserves Freelancer's schedule. The remaining ${m(sched.balance)} is due within ${netDays} days of final delivery.`
    );
  } else {
    payBody.push(`The full fee is due within ${netDays} days of final delivery.`);
  }
  if (lateFeePct > 0) {
    payBody.push(
      `Invoices unpaid after the due date accrue a late fee of ${lateFeePct}% per month (or the maximum allowed by law, if lower). Freelancer may pause work while any invoice is more than 7 days overdue.`
    );
  }
  sections.push({ heading: `${changeOrders ? 4 : 3}. Fees & Payment`, body: payBody });

  let n = changeOrders ? 5 : 4;

  if (revisionRounds > 0) {
    sections.push({
      heading: `${n++}. Revisions & Feedback`,
      body: [
        `The fee includes ${revisionRounds} round${revisionRounds === 1 ? '' : 's'} of consolidated revisions. Client agrees to send consolidated feedback within 5 business days of each delivery; delays extend the timeline accordingly.`
      ]
    });
  }

  sections.push({
    heading: `${n++}. Ownership & Intellectual Property`,
    body: [
      ipOnPayment
        ? 'Ownership of the final deliverables transfers to Client once all fees under this Agreement have been paid in full. Until then, Freelancer grants Client a limited license to review the work.'
        : 'Ownership of the final deliverables transfers to Client upon delivery.',
      "Freelancer keeps ownership of pre-existing tools, code, and templates, and grants Client a non-exclusive license to use them as part of the deliverables. Freelancer may show non-confidential work in a portfolio unless Client objects in writing."
    ]
  });

  sections.push({
    heading: `${n++}. Cancellation`,
    body: [
      killFeePct > 0
        ? `Either party may end this Agreement with 7 days' written notice. If Client cancels, Client pays for all work completed to date plus a cancellation fee of ${killFeePct}% of the remaining unpaid balance. The deposit is non-refundable once work has started.`
        : "Either party may end this Agreement with 7 days' written notice. Client pays for all work completed up to the notice date."
    ]
  });

  sections.push({
    heading: `${n++}. Confidentiality, Independence & Liability`,
    body: [
      'Both parties will keep the other\'s non-public business information confidential. Freelancer is an independent contractor responsible for their own taxes, equipment, and insurance.',
      "Freelancer's total liability under this Agreement is limited to the fees actually paid by Client."
    ]
  });

  sections.push({
    heading: `${n++}. Governing Law`,
    body: [`This Agreement is governed by the laws of ${law}.`]
  });

  const title = `Freelance Services Agreement — ${project}`;
  const signature = [
    'Signatures',
    `Client: ${client}    Signature: ____________________    Date: __________`,
    `Freelancer: ${freelancer}    Signature: ____________________    Date: __________`
  ];
  const disclaimer = 'This template is a starting point for a plain-English agreement and is not legal advice. Laws differ by location; have a qualified professional review it for important projects.';

  const plainText = [
    title,
    '',
    ...sections.flatMap((s) => [s.heading, ...s.body, '']),
    ...signature,
    '',
    disclaimer
  ].join('\n');

  return { title, sections, signature, disclaimer, schedule: sched, plainText };
}
