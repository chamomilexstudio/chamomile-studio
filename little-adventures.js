/* A pair of small, optional detours into existing site content. */
(() => {
  const choose = (items, prior) => {
    const options = items.filter(item => item !== prior);
    return options[Math.floor(Math.random() * options.length)] || items[0];
  };
  const commonplace = document.querySelector('[data-commonplace]');
  if (commonplace) {
    const passages = Array.from(document.querySelectorAll('.quote-section blockquote'));
    const result = commonplace.querySelector('.drawn-passage');
    let prior;
    commonplace.querySelector('button').addEventListener('click', () => {
      if (!passages.length) return;
      prior = choose(passages, prior);
      const copy = prior.cloneNode(true);
      // The selection is a local copy of the existing attributed passage.
      copy.removeAttribute('id');
      copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
      result.replaceChildren(copy);
      result.hidden = false;
    });
  }
  const journal = document.querySelector('[data-journal]');
  if (journal) {
    const entries = Array.from(document.querySelectorAll('.archive-entries a'));
    const result = journal.querySelector('.journal-choice');
    const link = result.querySelector('a');
    let prior;
    journal.querySelector('button').addEventListener('click', () => {
      if (!entries.length) return;
      prior = choose(entries, prior);
      link.href = prior.href;
      link.textContent = prior.textContent + ' →';
      result.hidden = false;
    });
  }
})();
