// What tilting does to play. A rule gets the torque before and after a pick and the level's
// limit, and returns a lose reason or null. To change the design, add a rule and point
// ACTIVE_TILT_RULE at it; no other file needs to change.
export const TILT_RULES = {
  // Tân's rule: lean too far to either side and the whole grid spills. If something else already left it past the limit
  // (the magnet), only a pick that makes it worse loses.
  topple: (before, after, limit) =>
    Math.abs(after) > limit && Math.abs(after) > Math.abs(before) ? 'topple' : null,
  // The scale moves but never ends the level.
  visualOnly: () => null,
};
export const ACTIVE_TILT_RULE = 'topple';
