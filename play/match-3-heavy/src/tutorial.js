// Level 1 script: one short line per step. A hand points at the pet (`allow`) or booster to tap, until `done`.
const left = (g, kind) => g.gridIds().filter(id => g.items[id].kind === kind).length;
const only = kind => (g, id) => g.items[id].kind === kind && g.canPick(id);
export const TUTORIAL = [
  { text: 'Tap the chick!', allow: only('chick'), done: g => left(g, 'chick') < 3 },
  { text: 'Get 3 of a kind to clear them.', allow: only('chick'), done: g => !left(g, 'chick') },
  { text: 'The scale is tipping right! Take from the right to level it.', allow: only('dragon'), done: g => !left(g, 'dragon') },
  { text: 'Stuck? Magnet grabs 3 of a kind.', booster: 'magnet', allow: () => false, done: g => g.boosters.magnet < g.level.boosters.magnet },
  { text: 'Clear them all! Don\'t tip the scale or fill the tray.', done: g => g.status === 'won' },
];
// One line shown at the start of a level that brings something new.
export const TIPS = {
  2: 'More dots on the head = heavier. Each dot moves the needle one step.',
  3: 'Barrels hide a pet. Clear the spot beside one to open it.',
  5: 'Pipes send out more pets. The dots show how many are left.',
  6: 'Frozen! Take a pet right beside it to break the ice.',
  11: 'Roped pets go together: tap one, both take a slot.',
};
