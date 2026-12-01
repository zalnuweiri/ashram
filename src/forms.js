// Sends a form to /api/form without leaving the page (server/form.js emails it to you).
export function wireForm(form, status, thanks) {
  form.action = '/api/form';
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    status.textContent = 'Sending…';
    try {
      const res = await fetch('/api/form', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)).toString(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '');
      form.reset();
      form.querySelectorAll('label, button').forEach((el) => (el.hidden = true));
      status.textContent = thanks;
    } catch (err) {
      btn.disabled = false;
      status.textContent = err.message || "That didn't send. Please try again in a moment.";
    }
  });
}
