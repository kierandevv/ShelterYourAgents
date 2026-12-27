// Tells you when an agent needs you or finishes: a desktop notification, a short sound, or both.
const AGAIN = 10e3;   // the same news about the same agent within this time is a repeat

// Compares each new list with what was seen before and returns only the news.
export class Watcher {
  constructor() { this.seen = null; this.told = new Map(); }

  update(list, now = Date.now()) {
    const first = !this.seen, news = []; this.seen ??= new Map();   // agents that drop out are remembered, so coming back is not news
    for (const a of list) {
      const was = this.seen.get(a.id), at = a.act?.at ?? 0, text = a.act?.detail || 'Waiting for you';
      this.seen.set(a.id, { status: a.status, asked: a.status === 'waiting' ? at : was?.asked, text: a.status === 'waiting' ? text : was?.text });
      if (first) continue;
      if (a.status === 'waiting') { if (was?.asked !== at && (was?.status !== 'waiting' || was.text !== text)) this.add(news, a, 'waiting', text, now); }
      else if (a.status === 'idle' && was?.status === 'working' && !a.parent) this.add(news, a, 'done', now - a.lastAt > 60e3 ? 'quiet' : 'finished', now);
    }
    return news;
  }

  add(news, a, kind, text, now) {
    const key = `${a.id} ${kind}`, last = this.told.get(key);
    if (last && last.text === text && now - last.at < AGAIN) return;
    this.told.set(key, { text, at: now }); news.push({ id: a.id, kind, text, at: kind === 'waiting' ? a.act?.at ?? 0 : a.lastAt, agent: a });
  }
}

// What a notification says. `name` is the provider, such as Claude.
export function wording({ kind, text, agent: a }, name) {
  const from = a.project ? `${name}, ${a.project}` : name;
  if (kind === 'waiting') return { title: `${a.title} needs you`, body: `${text}\n${from}` };
  return { title: text === 'quiet' ? `${a.title} has gone quiet` : `${a.title} has finished`, body: from };
}

const BLOCKED = 'Your browser is blocking notifications from the vault. Open the site settings next to the address bar, allow notifications, then turn this on again.';

export class Alerts {
  constructor({ store, open, name, icon, win = globalThis }) {
    Object.assign(this, { store, open, name, icon, win, watcher: new Watcher(), shown: new Map(), note: '', ctx: null });
    this.on = { notify: store.get('notify', false) === true, sound: store.get('sound', false) === true };
    win.addEventListener('storage', (e) => { if (e.key in this.on) this.on[e.key] = store.get(e.key, false) === true; });   // changed in another tab
    for (const t of ['pointerdown', 'pointerup', 'keydown']) win.addEventListener(t, () => { if (this.on.sound) this.wake(); }, true);   // browsers keep a page silent until it is used
  }

  // Why notifications cannot work here at all, or '' when they can.
  get missing() {
    if (!this.win.isSecureContext) return 'Notifications do not work on this device, because browsers only allow them over a secure connection and your phone reaches the vault without one. Open the vault on your computer to use them. Sound can still work here while this page is open.';
    return 'Notification' in this.win ? '' : 'This browser cannot show notifications.';
  }
  get notifying() { return this.on.notify && !this.missing && this.win.Notification.permission === 'granted'; }
  get problem() { return this.missing ? '' : this.win.Notification.permission === 'denied' ? BLOCKED : this.note; }
  get silent() { return this.on.sound && this.ctx?.state !== 'running'; }

  set(key, v) { this.on[key] = v; this.store.set(key, v); }

  async setNotify(v) {
    this.note = ''; if (this.missing) return;
    if (!v) { this.set('notify', false); return; }
    const N = this.win.Notification; let p = N.permission;
    if (p === 'default') try { p = await N.requestPermission(); } catch { p = N.permission; }
    if (p !== 'granted') { this.set('notify', false); if (p !== 'denied') this.note = 'Notifications are still off, because the browser did not get a yes. Turn this on to be asked again.'; return; }
    this.set('notify', true); this.show('hello', 'hello', { title: 'Notifications are on', body: 'You will hear from the vault when an agent needs you or finishes.' });
  }

  async setSound(v) { this.set('sound', v); if (v) { await this.wake(); this.play('waiting'); } }

  // Called with every list of agents, also while everything is off, so turning alerts on never brings up old news.
  update(list) {
    const news = this.watcher.update(list);
    for (const a of list) if (a.status !== 'waiting' && this.shown.get(a.id)?.kind === 'waiting') this.drop(a.id);   // already answered
    if (!news.length) return;
    if (this.notifying) for (const n of news) this.show(n.id, n.kind, wording(n, this.name(n.agent)), n.at);
    this.play(news.some((n) => n.kind === 'waiting') ? 'waiting' : 'done');
  }

  show(id, kind, { title, body }, at = 0) {
    this.drop(id);
    try {
      const n = new this.win.Notification(title, { body, icon: this.icon?.(), tag: `${id} ${kind} ${at}` });   // the tag keeps two open tabs from showing it twice
      n.onclick = () => { this.win.focus(); n.close(); if (kind !== 'hello') this.open(id); };
      this.shown.set(id, { n, kind });
    } catch { this.set('notify', false); this.note = 'This browser cannot show notifications from a page.'; }   // Android browsers
  }
  drop(id) { this.shown.get(id)?.n.close(); this.shown.delete(id); }

  async wake() {
    const C = this.win.AudioContext || this.win.webkitAudioContext; if (!C) return;
    try { this.ctx ??= new C(); if (this.ctx.state !== 'running') await this.ctx.resume(); } catch { /* stays silent */ }
  }

  play(kind) {
    const c = this.ctx; if (!this.on.sound || c?.state !== 'running') return;   // never queue sounds up for later
    (kind === 'waiting' ? [660, 880, 660, 880] : [784, 523]).forEach((hz, i) => {
      const t = c.currentTime + 0.02 + i * 0.13, o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.value = hz; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.22);
    });
  }
}
