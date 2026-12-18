import { loopWhileVisible, mix, motionOn } from './motion';

/** Petals lean slightly toward the pointer and the pupil follows it. */
export function initHero(): void {
  const world = document.querySelector<HTMLElement>('[data-world]');
  const button = world?.querySelector<HTMLButtonElement>('[data-flower]');
  if (!world || !button) return;
  button.addEventListener('click', () => {
    if (!motionOn()) return;
    button.classList.remove('bloom');
    void button.offsetWidth; // restart the CSS animation
    button.classList.add('bloom');
  });
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  const petals = [...button.querySelectorAll<SVGGElement>('[data-petal]')].map((el) => ({ el, angle: (Number(el.dataset.petal) - 90) * (Math.PI / 180), s: 1 }));
  const pupil = button.querySelector<SVGCircleElement>('.pupil');
  let px = 0, py = 0, power = 0, ex = 0, ey = 0;
  addEventListener('pointermove', (e) => {
    const r = button.getBoundingClientRect();
    px = e.clientX - (r.left + r.width / 2);
    py = e.clientY - (r.top + r.height / 2);
    power = Math.max(0, 1 - Math.hypot(px, py) / (innerWidth * 0.5));
  }, { passive: true });
  document.addEventListener('pointerleave', () => { power = 0; });

  loopWhileVisible(world, () => {
    if (power === 0 && Math.abs(ex) + Math.abs(ey) < 0.01 && petals.every((p) => Math.abs(p.s - 1) < 0.001)) return;
    const to = Math.atan2(py, px);
    for (const p of petals) {
      p.s = mix(p.s, 1 + Math.max(0, Math.cos(to - p.angle)) ** 3 * power * 0.08, 0.05);
      p.el.style.setProperty('--lean', p.s.toFixed(4));
    }
    const len = Math.hypot(px, py) || 1;
    ex = mix(ex, (px / len) * 4 * power, 0.05);
    ey = mix(ey, (py / len) * 4 * power, 0.05);
    pupil?.setAttribute('transform', `translate(${ex.toFixed(2)} ${ey.toFixed(2)})`);
  });
}
