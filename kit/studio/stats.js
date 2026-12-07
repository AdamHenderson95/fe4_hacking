// How the game works out stats (2.4), from its own stat getters ($84:9AE5 HP, $84:9B15 Str … $84:9CED Res).
// A generic (class-based) unit has no stats of its own: each is the class base plus the class growth times
// its level, divided by 100 and rounded down ($84:FB61). Unlike named units these aren't capped at 30 (or 80
// HP), and they have no Luck. A Power, Magic, Skill or Speed ring a unit carries adds 5 on top.
export const GSTATS = [['hp', 'HP'], ['str', 'Str'], ['mag', 'Mag'], ['skl', 'Skl'], ['spd', 'Spd'], ['def', 'Def'], ['res', 'Res']];

export function genericStats(cls, level) {
  const out = {};
  const lv = Math.max(0, Number(level) || 0);
  for (const [k] of GSTATS) out[k] = Number(cls?.['base_' + k] || 0) + Math.floor(Number(cls?.['g_' + k] || 0) * lv / 100);
  return out;
}

export const classRow = (tables, index) => tables.classes?.rows.find(c => c.index === String(index));
