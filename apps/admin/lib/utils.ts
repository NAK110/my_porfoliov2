export { cn } from 'cn';

// * Controls grow to 44px on touch screens.
export const touch = 'pointer-coarse:h-11';

// * A copy with two items in each other's places, as the up and down buttons ask.
export function swapped<Item>(items: Item[], from: number, to: number) {
  const next = [...items];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}
