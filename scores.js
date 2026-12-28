'use strict';

const SCORES_URL = '';

const Online = (() => {
  const rows = new Map();
  let ready = false;
  let onChange = () => {};

  const top = () => [...rows.values()].sort((a, b) => b.score - a.score).slice(0, 10);

  function apply(path, data) {
    const id = path.slice(1);
    if (id) {
      if (data) rows.set(id, { id, ...data });
      else rows.delete(id);
    } else {
      rows.clear();
      for (const [key, value] of Object.entries(data || {})) rows.set(key, { id: key, ...value });
    }
  }

  function receive(event) {
    const { path, data } = JSON.parse(event.data);
    const before = top()[0];
    if (event.type === 'patch') {
      for (const [key, value] of Object.entries(data)) apply('/' + key, value);
    } else {
      apply(path, data);
    }
    const leader = top()[0];
    const record = ready && leader && (!before || leader.score > before.score);
    ready = true;
    onChange(record ? leader : null);
  }

  return {
    get ready() { return ready; },
    top,
    listen(callback) {
      if (!SCORES_URL) return;
      onChange = callback;
      const source = new EventSource(`${SCORES_URL}/scores.json?orderBy="score"&limitToLast=10`);
      source.addEventListener('put', receive);
      source.addEventListener('patch', receive);
    },
    async send(name, score) {
      if (!SCORES_URL) return null;
      try {
        const res = await fetch(`${SCORES_URL}/scores.json`, {
          method: 'POST',
          body: JSON.stringify({ name, score }),
        });
        return res.ok ? (await res.json()).name : null;
      } catch {
        return null;
      }
    },
  };
})();
