import { describe, expect, it } from 'vitest';
import { CAMPAIGNS, CONCERNS, buildPressureInsight, questionsFor } from './acquisition/pressureCheck';
import { buildMemberReport, renderReportHTML } from './reports/report';
import { COMBINED_CENTS, PRODUCTS, priceLabel } from './products';
import { emptyData } from './types';
import { reducer } from './logic';

describe('Pressure Check', () => {
  it('asks three adaptive questions for every concern and builds a complete insight', () => {
    for (const c of CONCERNS) {
      const qs = questionsFor(c.value);
      expect(qs.map((q) => q.id)).toEqual(['detail', 'posture', 'steady']);
      for (const d of qs[0].options)
        for (const p of qs[1].options)
          for (const st of qs[2].options) {
            const r = buildPressureInsight({ concern: c.value, detail: d.value, posture: p.value, steady: st.value }, 'holidays', '2026-12-01');
            expect(r.subtitle).toBe(c.label);
            expect(r.answers).toHaveLength(4);
            expect(r.awareness.length).toBeGreaterThan(40);
            expect(r.perspective.length).toBeGreaterThan(40);
            expect(r.actions).toHaveLength(3);
            expect(r.principle.name).toMatch(/Under Pressure$/);
            expect(['low', 'medium', 'high']).toContain(r.urgency);
            expect(r.campaign).toBe(CAMPAIGNS.holidays.name);
            expect(!!r.support).toBe(st.value === 'low');
          }
    }
  });

  it('reuses the AIOP engine: deadline concerns are high urgency', () => {
    const r = buildPressureInsight({ concern: 'deadline', detail: 'week', posture: 'solo', steady: 'mid' });
    expect(r.urgency).toBe('high');
    expect(r.principle.name).toBe('Prepare Under Pressure');
  });

  it('adapts the principle to the answers', () => {
    expect(buildPressureInsight({ concern: 'communication', detail: 'react', posture: 'represented', steady: 'high' }).principle.name).toBe('Respond Under Pressure');
    expect(buildPressureInsight({ concern: 'money', detail: 'fees', posture: 'represented', steady: 'low' }).principle.name).toBe('Breathe Under Pressure');
  });
});

describe('Performance Wellness report', () => {
  it('renders a standalone, escaped one-page HTML report with the disclaimer', () => {
    const r = buildPressureInsight({ concern: 'evidence', detail: 'scattered', posture: 'solo', steady: 'mid' });
    const html = renderReportHTML({ ...r, preparedFor: '<script>x</script>' });
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('Your next three actions');
    expect(html).toContain('not legal advice');
    expect(html).not.toContain('<script>x</script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('builds a member report from real check-ins and case data', () => {
    let d = reducer(emptyData(), {
      type: 'createCase',
      case: { id: 'c1', name: 'Smith divorce', caseType: '', myRole: '', court: '', caseNumber: '', otherParty: '', representation: 'lawyer', stage: 'filed', goals: '', createdAt: '2026-12-01T00:00:00Z' },
    });
    d = reducer(d, { type: 'setWellness', patch: { checkIns: [{ id: 'k', date: '2026-12-01', stress: 4, sleep: 1, control: '', note: '', createdAt: '' }] } });
    const r = buildMemberReport(d, 'c1', '2026-12-01');
    expect(r.subtitle).toContain('Smith divorce');
    expect(r.awareness).toMatch(/heavy week/);
    expect(r.actions).toHaveLength(3);
  });
});

describe('commercial pricing authority', () => {
  it('LawAid AI $49, Mind Mastery $197, combined $246, no credits', () => {
    expect(priceLabel(PRODUCTS['lawaid-ai'].priceCents)).toBe('$49');
    expect(priceLabel(PRODUCTS['mind-mastery'].priceCents)).toBe('$197');
    expect(priceLabel(COMBINED_CENTS)).toBe('$246');
    expect(JSON.stringify(PRODUCTS)).not.toMatch(/credit/i);
  });
});
