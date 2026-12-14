(() => {
  // Motion stays off for visitors who ask their device for reduced motion.
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // With reduced motion, only the two click controls stay on.
  const all = window.EFFECTS || {};
  const on = calm ? { minimise: all.minimise, taskbar: all.taskbar } : all;
  const root = document.documentElement;
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  Object.keys(on).forEach(k => on[k] && root.classList.add('fx-' + k));

  // Run fn once, the first time el scrolls into view.
  const whenSeen = (el, fn) => {
    if (!('IntersectionObserver' in window)) return fn();
    const io = new IntersectionObserver(([x]) => {
      if (x.isIntersecting) { io.disconnect(); fn(); }
    }, { rootMargin: '0px 0px -60px 0px' });
    io.observe(el);
  };

  // CRT screen: faint scanlines, plus one short screen-on when the page appears.
  const powerOn = () => {
    if (!on.crt) return;
    const flash = document.createElement('div');
    flash.className = 'crt-on';
    flash.setAttribute('aria-hidden', 'true');
    document.body.append(flash);
    setTimeout(() => flash.remove(), 700);
  };

  // Name typing. Letters are only hidden, so the layout never jumps.
  const h1 = document.querySelector('h1');
  let type = () => {};
  if (on.typing && h1) {
    const text = h1.textContent;
    h1.setAttribute('aria-label', text);
    h1.innerHTML = text.split(' ').map(w =>
      '<span class="word" aria-hidden="true">' + [...w].map(c => '<span class="ch">' + c + '</span>').join('') + '</span>').join(' ');
    const chars = $$('.ch', h1);
    type = () => chars.forEach((c, i) => setTimeout(() => {
      chars.forEach(x => x.classList.remove('cursor'));
      c.classList.add('shown', 'cursor');
    }, 250 + i * 110));
  }

  // Boot screen: about 1.6 seconds, skippable, once per visit.
  let seen = false;
  try { seen = sessionStorage.getItem('booted'); sessionStorage.setItem('booted', '1'); } catch (e) {}
  if (on.boot && !seen && !location.hash) {
    const boot = document.createElement('div');
    boot.className = 'boot';
    boot.innerHTML = '<p>Booting ASAD.SYS...</p><div class="progress"><i></i></div><button class="btn" type="button">Skip</button>';
    document.body.append(boot);
    let done = false;
    const end = () => { if (done) return; done = true; boot.remove(); removeEventListener('keydown', end); powerOn(); type(); };
    boot.addEventListener('click', end);
    addEventListener('keydown', end);
    setTimeout(end, 1600);
  } else { powerOn(); type(); }

  // Only three windows open: photo, A3T and contact.
  if (on.windows) $$('#about .win, #venture .win, #contact .win').forEach(w => {
    w.classList.add('closed');
    whenSeen(w, () => w.classList.replace('closed', 'opening'));
  });

  // Results slide open and shut.
  if (on.hover) $$('details').forEach(d => {
    const summary = d.querySelector('summary');
    let running;
    let opening = d.open;
    summary.addEventListener('click', ev => {
      ev.preventDefault();
      const from = d.offsetHeight;
      opening = running ? !opening : !d.open;
      if (running) running.cancel();
      d.open = true;
      const to = opening ? d.scrollHeight : summary.offsetHeight;
      d.style.overflow = 'hidden';
      running = d.animate({ height: [from + 'px', to + 'px'] }, { duration: 320, easing: 'ease-out' });
      running.onfinish = () => { d.open = opening; d.style.overflow = ''; running = null; };
    });
  });

  // Section headings print out in blocks, like an old screen drawing a line.
  if (on.headings) $$('main h2').forEach(h => {
    h.classList.add('unprinted');
    whenSeen(h.parentElement, () => h.classList.replace('unprinted', 'printing'));
  });

  // Loading bar under the menu shows how far down the page you are.
  const header = document.querySelector('header');
  if (on.progress && header) {
    const bar = document.createElement('div');
    bar.className = 'read';
    bar.setAttribute('aria-hidden', 'true');
    bar.innerHTML = '<i></i>';
    header.append(bar);
    const update = () => {
      const max = root.scrollHeight - innerHeight;
      bar.firstChild.style.width = (max > 0 ? Math.min(scrollY / max, 1) * 100 : 0) + '%';
    };
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    update();
  }

  // Working minimise button, replacing the decorative controls.
  if (on.minimise) $$('main .win').forEach(w => {
    const bar = w.querySelector('.bar'), body = w.querySelector('.body');
    const name = bar.querySelector('span').textContent;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'min';
    const label = open => {
      btn.textContent = open ? '_' : '□';
      btn.setAttribute('aria-label', (open ? 'Minimise ' : 'Restore ') + name);
      btn.setAttribute('aria-expanded', open);
    };
    let open = true, anim;
    label(open);
    btn.addEventListener('click', () => {
      const from = body.offsetHeight;
      if (anim) anim.cancel();
      open = !open;
      label(open);
      body.hidden = false;
      if (!open) w.classList.add('minimised');
      const to = open ? body.offsetHeight : 0;
      body.style.overflow = 'hidden';
      anim = body.animate(
        { height: [from + 'px', to + 'px'], paddingBlock: open ? ['0px', '22px'] : ['22px', '0px'] },
        { duration: calm ? 0 : 260, easing: 'steps(8, end)' });
      // Photo and hero windows use their own padding, so let CSS decide it.
      if (w.matches('.big') || w.closest('.about')) anim.effect.setKeyframes({ height: [from + 'px', to + 'px'] });
      anim.onfinish = () => { w.classList.toggle('minimised', !open); body.hidden = !open; body.style.overflow = ''; anim = null; };
    });
    bar.querySelector('i').replaceWith(btn);
  });

  // Taskbar with a Start menu and the visitor's local time.
  if (on.taskbar) {
    const task = document.createElement('div');
    task.className = 'taskbar';
    task.innerHTML = '<button class="btn start" type="button" aria-expanded="false" aria-controls="startmenu">Start</button>' +
      '<nav id="startmenu" aria-label="Start menu" hidden></nav><time></time>';
    const start = task.querySelector('.start'), menu = task.querySelector('#startmenu');
    $$('header nav a').forEach(a => menu.append(a.cloneNode(true)));
    const show = v => { menu.hidden = !v; start.setAttribute('aria-expanded', v); };
    start.addEventListener('click', () => show(menu.hidden));
    menu.addEventListener('click', () => show(false));
    addEventListener('click', e => { if (!task.contains(e.target)) show(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { show(false); start.focus(); } });
    const clock = task.querySelector('time');
    const tick = () => { clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };
    tick();
    setInterval(tick, 10000);
    document.body.append(task);
  }

  if (on.countUp) $$('.stats b').forEach(b => {
    const final = b.textContent, end = Number(final.replace(/,/g, ''));
    if (!end) return;
    whenSeen(b, () => {
      const start = performance.now();
      const step = now => {
        const t = Math.min((now - start) / 1400, 1);
        b.textContent = t < 1 ? Math.round(end * (1 - (1 - t) ** 3)).toLocaleString('en-US') : final;
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  });

  if (on.background) $$('main > section').forEach((s, i) => {
    [0, 1].forEach(n => {
      const c = document.createElement('span');
      c.className = 'cloud';
      c.setAttribute('aria-hidden', 'true');
      c.style.top = (n ? 62 : 8) + (i % 3) * 5 + '%';
      c.style.animationDuration = 45 + n * 20 + (i % 4) * 6 + 's';
      c.style.animationDelay = -(i * 11 + n * 29) + 's';
      s.prepend(c);
    });
  });

  if (on.skills) $$('#skills .win').forEach(w => {
    $$('li', w).forEach((li, i) => li.style.setProperty('--i', i));
    w.classList.add('waiting');
    whenSeen(w, () => w.classList.remove('waiting'));
  });
})();
