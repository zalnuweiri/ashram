// Netlify Forms, sent without leaving the page. Netlify finds each form in the
// built HTML at deploy time (data-netlify="true"); submissions land in the Netlify
// dashboard under Forms, and it can email them to you.
export function wireForm(form, status, thanks) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    status.textContent = 'Sending…';
    try {
      const res = await fetch('/', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)).toString(),
      });
      if (!res.ok) throw new Error(String(res.status));
      form.reset();
      form.querySelectorAll('label, button').forEach((el) => (el.hidden = true));
      status.textContent = thanks;
    } catch {
      btn.disabled = false;
      status.textContent = "That didn't send. Please try again in a moment.";
    }
  });
}
