// Levels are data. Maps are drawn as on screen: the top line is nearest the way out and the tray.
//   o pet   ? pet in a barrel   * pet in ice (breaks when a pet beside it leaves)
//   A A two pets on one rope, side by side (any capital)
//   # rock   . open floor   space = outside the board, so a map can have any shape (8 by 8 at most)
//   ^ v < > pipe pointing that way; `pipes` gives how many wait in each
// A pet can leave from any cell with nothing but outside above it.
// Total pets must be a multiple of 3. `limit` is how many steps the scale can lean before it
// tips over: lower is harder. `seed` fixes the deal. Tags follow a beat of five:
// easy, easy, normal, easy, hard. New things: barrels from 3, pipes from 5, ice from 6, ropes from 11.
const Y = 'chick', F = 'dragon', B = 'skunk', O = 'fox', K = 'pig', M = 'beetle', R = 'crab', D = 'unicorn';
const boosters = { undo: 3, stepOut: 3, shuffle: 3, magnet: 3 };
/** The core counts rows towards the way out, so the drawing is turned over. */
const map = (...lines) => lines.toReversed().map(l => l.replace(/[\^v]/g, ch => (ch === 'v' ? '^' : 'v')));

export const LEVELS = [
  { id: 1, tag: 'easy', tutorial: true, limit: 5, seed: 1, boosters, layout: [[Y, B, B, F], [Y, B, B, F], [Y, B, B, F]],
    map: map('oooo', 'oooo', 'oooo') },
  { id: 2, tag: 'easy', limit: 5, seed: 1, boosters, kinds: [Y, B, F, O], map: map(
    ' oooo ',
    'oooooo',
    'oooooo',
    '  oo  ') },
  { id: 3, tag: 'normal', limit: 4, seed: 1, boosters, kinds: [Y, F, O, K, R], map: map(
    '  oo  ',
    ' o??o ',
    'oooooo',
    'oooooo',
    ' o??o ',
    '  oo  ') },
  { id: 4, tag: 'easy', limit: 5, seed: 1, boosters, kinds: [Y, B, O, K], map: map(
    'oooooo',
    'oooooo',
    'oo  oo',
    'oo  oo',
    'o?oo?o',
    ' oooo ') },
  { id: 5, tag: 'hard', limit: 4, seed: 1, boosters, kinds: [Y, B, K, M, R], pipes: [5, 5], map: map(
    ' oo  oo ',
    'oooooooo',
    'oooooooo',
    'o?oooo?o',
    ' oooooo ',
    '  ^oo^  ',
    '   oo   ') },

  { id: 6, tag: 'easy', limit: 5, seed: 1, boosters, kinds: [Y, F, B, O], map: map(
    'oooooo',
    'o*oo*o',
    ' oooo ',
    ' ?oo? ',
    'o*oo*o',
    ' oooo ') },
  { id: 7, tag: 'easy', limit: 5, seed: 1, boosters, kinds: [Y, B, K, O], map: map(
    '  oooo  ',
    ' o*oo*o ',
    'oooooooo',
    'oo?**?oo',
    '   oo   ',
    '   oo   ') },
  { id: 8, tag: 'normal', limit: 5, seed: 6, boosters, kinds: [Y, F, O, M, D], pipes: [5, 5], map: map(
    'ooo  ooo',
    'o*o  o*o',
    'oooooooo',
    'oo?**?oo',
    'ooo  ooo',
    'o^o  o^o') },
  { id: 9, tag: 'easy', limit: 5, seed: 1, boosters, kinds: [F, B, K, M], map: map(
    '   oo   ',
    '  o**o  ',
    ' oooooo ',
    'oo?oo?oo',
    ' o*oo*o ',
    '  oooo  ') },
  { id: 10, tag: 'hard', limit: 3, seed: 4, boosters, kinds: [Y, F, B, O, K, R], pipes: [6, 6], map: map(
    'o  oo  o',
    'oo oo oo',
    'oooooooo',
    'o*o**o*o',
    'oo?oo?oo',
    'o^oooo^o',
    'oooooooo') },

  { id: 11, tag: 'easy', limit: 5, seed: 1, boosters, kinds: [Y, F, B, O], map: map(
    'oo  oo',
    'oAooBo',
    'oAooBo',
    ' o??o ',
    'oooooo',
    'oo  oo') },
  { id: 12, tag: 'easy', limit: 5, seed: 1, boosters, kinds: [Y, B, K, O], map: map(
    'oo    oo',
    'oA    Bo',
    'oA    Bo',
    'o*oooo*o',
    'oo?oo?oo',
    '   oo   ') },
  { id: 13, tag: 'normal', limit: 5, seed: 2, boosters, kinds: [Y, F, O, M, D], pipes: [3, 3], map: map(
    'ooo  ooo',
    'oAAooBBo',
    ' *oooo* ',
    '  o??o  ',
    ' ooCCoo ',
    'oo^oo^oo',
    'ooo  ooo') },
  { id: 14, tag: 'easy', limit: 5, seed: 1, boosters, kinds: [F, B, K, M], map: map(
    '   oo   ',
    '  oooo  ',
    ' oAooBo ',
    '  AooB  ',
    ' *o??o* ',
    'oooooooo') },
  { id: 15, tag: 'hard', limit: 4, seed: 3, boosters, kinds: [Y, F, B, O, K, D], pipes: [6, 6], map: map(
    ' oo  oo ',
    'oAooooBo',
    'oAo**oBo',
    'o*oooo*o',
    'oo?##?oo',
    ' oCCDDo ',
    'oo^oo^oo',
    'oooooooo') },
];
