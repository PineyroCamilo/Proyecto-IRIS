import { loopWhileVisible, mix, motionOn } from './motion';

/** Petals lean toward the pointer, the pupil follows it, the brands orbit. */
export function initHero(): void {
  const world = document.querySelector<HTMLElement>('[data-world]');
  const button = world?.querySelector<HTMLButtonElement>('[data-flower]');
  if (!world || !button) return;
  const petals = [...button.querySelectorAll<SVGGElement>('[data-petal]')].map((el) => ({ el, angle: (Number(el.dataset.petal) - 90) * (Math.PI / 180), s: 1 }));
  const pupil = button.querySelector<SVGCircleElement>('.pupil');
  const orbit = world.querySelector<HTMLElement>('.orbit')!;
  const satellites = [...world.querySelectorAll<HTMLElement>('[data-satellite]')];
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let px = 0, py = 0, power = 0, ex = 0, ey = 0;
  // Wide screens start left, right and front; narrow ones above the petals and in front.
  const starts = innerWidth < 900 ? [Math.PI * 1.22, Math.PI * 1.78, Math.PI * 0.5] : [Math.PI * 0.93, Math.PI * 2.07, Math.PI * 0.5];
  let phase = 0, speed = 1, hold = false;

  if (fine) {
    addEventListener('pointermove', (e) => {
      const r = button.getBoundingClientRect();
      px = e.clientX - (r.left + r.width / 2);
      py = e.clientY - (r.top + r.height / 2);
      power = Math.max(0, 1 - Math.hypot(px, py) / (innerWidth * 0.55));
    }, { passive: true });
    document.addEventListener('pointerleave', () => { power = 0; });
  }
  button.addEventListener('click', () => {
    if (!motionOn()) return;
    button.classList.remove('bloom');
    void button.offsetWidth; // restart the CSS animation
    button.classList.add('bloom');
  });
  // A moving target is hard to hit: the orbit stops while someone aims at it.
  const list = world.querySelector('.satellites')!;
  list.addEventListener('pointerover', () => { hold = true; });
  list.addEventListener('pointerout', () => { hold = false; });
  list.addEventListener('focusin', () => { hold = true; });
  list.addEventListener('focusout', () => { hold = false; });

  const lookAt = () => {
    const len = Math.hypot(px, py) || 1;
    ex = mix(ex, (px / len) * 7 * power, 0.1);
    ey = mix(ey, (py / len) * 7 * power, 0.1);
    pupil?.setAttribute('transform', `translate(${ex.toFixed(2)} ${ey.toFixed(2)})`);
  };
  let rx = 0, ry = 0;
  new ResizeObserver(() => { rx = orbit.offsetWidth / 2; ry = orbit.offsetHeight / 2; }).observe(orbit);

  loopWhileVisible(world, (_, dt) => {
    const to = Math.atan2(py, px);
    const still = power === 0 && Math.abs(ex) + Math.abs(ey) < 0.01 && petals.every((p) => Math.abs(p.s - 1) < 0.001);
    if (!still) for (const p of petals) {
      const pull = Math.max(0, Math.cos(to - p.angle)) ** 3 * power;
      p.s = mix(p.s, 1 + pull * 0.24, 0.09);
      p.el.style.setProperty('--lean', p.s.toFixed(4));
    }
    if (!still) lookAt();

    speed = mix(speed, hold ? 0 : 1, 0.08);
    phase += dt * 0.00009 * speed;
    if (!rx) return;
    satellites.forEach((el, i) => {
      const th = phase + starts[i]!;
      const depth = (Math.sin(th) + 1) / 2;
      el.style.transform = `translate(-50%, -50%) translate(${(Math.cos(th) * rx).toFixed(1)}px, ${(Math.sin(th) * ry).toFixed(1)}px) scale(${(0.82 + depth * 0.18).toFixed(3)})`;
      // On narrow screens the petals would cover the names, so brands stay in front.
      el.style.zIndex = innerWidth < 900 || depth > 0.42 ? '3' : '0';
    });
  });
}
