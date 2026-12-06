(() => {
 const key = 'chamomile-physical-culture-v1', form = document.querySelector('#session'), list = document.querySelector('#log'), status = document.querySelector('#status');
 let entries = [];
 try { const raw = JSON.parse(localStorage.getItem(key) || '[]'); if (!Array.isArray(raw)) throw Error(); entries = raw.filter(x => x && typeof x.date === 'string' && ['Easy walk','Movement practice','Rest / recovery'].includes(x.kind)); } catch { status.textContent = 'Local records could not be read.'; }
 function render() { list.replaceChildren(); for (const entry of entries.slice().reverse()) { const li = document.createElement('li'); li.textContent = entry.date + ' — ' + entry.kind; list.append(li); } if (!entries.length) list.append(Object.assign(document.createElement('li'), {textContent:'No sessions recorded.'})); }
 function save(next) { try { localStorage.setItem(key, JSON.stringify(next)); entries = next; render(); status.textContent = 'Saved on this browser.'; } catch { status.textContent = 'Storage unavailable; nothing was saved.'; } }
 form.addEventListener('submit', e => { e.preventDefault(); const d = new Date(); const date = [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-'); save([...entries,{date,kind:document.querySelector('#kind').value}]); });
 document.querySelector('#clear').addEventListener('click', () => { if (confirm('Clear all local session entries?')) save([]); }); render();
})();
