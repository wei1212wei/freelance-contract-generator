import test from 'node:test';
import assert from 'node:assert/strict';
import { buildContract, computeSchedule, protectionScore, formatMoney, splitList } from './contract.js';

test('computeSchedule splits deposit and balance with currency precision', () => {
  assert.deepEqual(computeSchedule({ totalFee: 4800, depositPct: 50, currency: 'USD' }), { total: 4800, deposit: 2400, balance: 2400 });
  assert.deepEqual(computeSchedule({ totalFee: 1000.5, depositPct: 30, currency: 'USD' }), { total: 1000.5, deposit: 300.15, balance: 700.35 });
  assert.deepEqual(computeSchedule({ totalFee: 33333, depositPct: 50, currency: 'TWD' }), { total: 33333, deposit: 16667, balance: 16666 });
  assert.equal(formatMoney(1234.5, 'EUR'), '€1,234.50');
  assert.equal(formatMoney(50000, 'JPY'), '¥50,000');
});

test('buildContract includes protective clauses, scope, exclusions and payment terms', () => {
  const c = buildContract({
    freelancerName: 'Alex Chen',
    clientName: 'Acme SaaS Inc.',
    projectName: 'Marketing Site Redesign',
    scope: '- Homepage design\n- 3 landing pages\n\n- Deployment',
    exclusions: 'Copywriting',
    totalFee: 4800,
    depositPct: 50,
    netDays: 15,
    lateFeePct: 1.5,
    revisionRounds: 2,
    hourlyRate: 120,
    killFeePct: 25,
    governingLaw: 'California, USA'
  });
  const t = c.plainText;
  assert.ok(t.includes('Acme SaaS Inc. ("Client") and Alex Chen ("Freelancer")'));
  assert.ok(t.includes('- Homepage design') && t.includes('- 3 landing pages') && t.includes('- Deployment'));
  assert.ok(t.includes('NOT included') && t.includes('- Copywriting'));
  assert.ok(t.includes('50% deposit of $2,400.00'));
  assert.ok(t.includes('remaining $2,400.00 is due within 15 days'));
  assert.ok(t.includes('1.5% per month'));
  assert.ok(t.includes('2 rounds of consolidated revisions'));
  assert.ok(t.includes('$120.00 per hour'));
  assert.ok(t.includes('cancellation fee of 25%'));
  assert.ok(t.includes('paid in full'));
  assert.ok(t.includes('laws of California, USA'));
  assert.ok(t.includes('not legal advice'));
});

test('disabling clauses removes them and renumbers sections without gaps', () => {
  const c = buildContract({ totalFee: 1000, depositPct: 0, lateFeePct: 0, revisionRounds: 0, killFeePct: 0, changeOrders: false, ipOnPayment: false });
  const t = c.plainText;
  assert.ok(!t.includes('deposit of'));
  assert.ok(!t.includes('late fee'));
  assert.ok(!t.includes('Revisions & Feedback'));
  assert.ok(!t.includes('Changes to Scope'));
  assert.ok(t.includes('transfers to Client upon delivery'));
  const nums = c.sections.map((s) => Number(s.heading.split('.')[0]));
  assert.deepEqual(nums, nums.map((_, i) => i + 1));
  assert.ok(t.includes('[Freelancer Name]') && t.includes('[Client Name]'));
});

test('protectionScore counts enabled safeguards and lists missing ones', () => {
  assert.deepEqual(protectionScore({ depositPct: 50, lateFeePct: 1.5, revisionRounds: 2, killFeePct: 25 }).score, 6);
  const weak = protectionScore({ depositPct: 0, lateFeePct: 0, revisionRounds: 0, killFeePct: 0, changeOrders: false, ipOnPayment: false });
  assert.equal(weak.score, 0);
  assert.equal(weak.missing.length, 6);
  assert.deepEqual(splitList('1. One\n* Two\n\n  • Three  '), ['One', 'Two', 'Three']);
});
