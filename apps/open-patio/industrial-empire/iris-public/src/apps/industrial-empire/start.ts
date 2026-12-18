import { Game } from './game';

const root = document.querySelector<HTMLElement>('[data-ie]');
if (root) {
  const text = JSON.parse(document.getElementById('ie-text')!.textContent!);
  const game = new Game(root, text, root.dataset.tag!);
  // Only in test builds: lets the checks read the game and move its clock.
  if ('preview' in root.dataset) (window as unknown as { industrialEmpire: Game }).industrialEmpire = game;
}
