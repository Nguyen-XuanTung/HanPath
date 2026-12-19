import { describe, expect, it } from 'vitest';
import { cityMissions, getCityMissions, type CityLine } from '../../src/domain/immersion/cityMissions';

describe('city missions', () => {
  it('covers the 16 requested locations and the six restaurant levels', () => {
    const places = 'home kitchen restaurant cafe supermarket university library station airport hotel hospital park office bank bookshop mall'.split(' ');
    expect(new Set(cityMissions.map(m => m.placeId))).toEqual(new Set(places));
    expect(getCityMissions('restaurant').map(m => m.level)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(new Set(cityMissions.map(m => m.id)).size).toBe(cityMissions.length);
    expect(getCityMissions('unknown')).toEqual([]);
    for (const place of places) expect(new Set(getCityMissions(place).map(m => m.level)).size).toBeGreaterThanOrEqual(2);
  });

  it('gives every reachable scene a finite successful path with bilingual choices and contextual feedback', () => {
    const line = (text: CityLine) => {
      expect(text.zh).toMatch(/[\u3400-\u9fff]/u);
      expect(text.py).toMatch(/[a-zāáǎàēéěèīíǐìōóǒòūúǔùü]/iu);
      expect(text.vi.trim().length).toBeGreaterThan(1);
    };
    for (const mission of cityMissions) {
      const seen = new Set<number>();
      const visit = (index: number) => {
        if (seen.has(index)) return;
        seen.add(index);
        const turn = mission.turns[index];
        if (!turn) throw new Error(mission.id + ": invalid turn " + index);
        line(turn.prompt);
        expect(turn.choices.length).toBeGreaterThanOrEqual(2);
        expect(new Set(turn.choices.map(c => c.zh)).size).toBe(turn.choices.length);
        expect(turn.choices.some(c => c.next !== 'retry')).toBe(true);
        for (const choice of turn.choices) {
          line(choice);
          expect(choice.feedbackVi.trim().length).toBeGreaterThan(12);
          if (typeof choice.next === 'number') {
            expect(choice.next).toBeGreaterThan(index);
            expect(choice.next).toBeLessThan(mission.turns.length);
            visit(choice.next);
          }
        }
      };
      visit(0);
      expect(mission.turns.length).toBeGreaterThanOrEqual(2);
      expect(seen.size).toBe(mission.turns.length);
      expect(mission.turns[0]?.choices.every(choice => choice.next !== 'complete')).toBe(true);
      expect(mission.turns.some(turn => turn.choices.some(choice => choice.next === 'complete'))).toBe(true);
    }
  });

  it('follows different conversations for dining in and takeaway rather than grading one valid preference as wrong', () => {
    const mission = getCityMissions('restaurant')[0];
    expect(mission?.turns[0]?.choices.slice(0, 2).map(choice => choice.next)).toEqual([1, 2]);
    expect(mission?.turns[1]?.prompt.zh).toContain('坐');
    expect(mission?.turns[2]?.prompt.zh).toContain('筷子');
    expect(mission?.turns[2]?.choices.every(choice => choice.next === 'complete')).toBe(true);
  });
});
