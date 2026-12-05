(() => {
  const STORAGE_KEY = 'admission_scholar_waitlist';
  const LAUNCH_STORAGE_KEY = 'admission_scholar_launch_target';

  // Persist a rolling 30-day launch target so the countdown stays consistent across refreshes
  function getLaunchTimestamp() {
    try {
      const saved = localStorage.getItem(LAUNCH_STORAGE_KEY);
      if (saved) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed) && parsed > Date.now()) {
          return parsed;
        }
      }
      const target = Date.now() + 30 * 24 * 60 * 60 * 1000;
      localStorage.setItem(LAUNCH_STORAGE_KEY, String(target));
      return target;
    } catch {
      return Date.now() + 30 * 24 * 60 * 60 * 1000;
    }
  }

  const targetTime = getLaunchTimestamp();
  const daysEl = document.getElementById('days');
  const hoursEl = document.getElementById('hours');
  const minutesEl = document.getElementById('minutes');
  const secondsEl = document.getElementById('seconds');
  const yearEl = document.getElementById('year');

  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  function pad(value) {
    return String(value).padStart(2, '0');
  }

  function updateCountdown() {
    const remaining = Math.max(0, targetTime - Date.now());
    const totalSeconds = Math.floor(remaining / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (daysEl) daysEl.textContent = pad(days);
    if (hoursEl) hoursEl.textContent = pad(hours);
    if (minutesEl) minutesEl.textContent = pad(minutes);
    if (secondsEl) secondsEl.textContent = pad(seconds);
  }

  updateCountdown();
  setInterval(updateCountdown, 1000);

  // Early access form handling
  const form = document.getElementById('notifyForm');
  const emailInput = document.getElementById('emailInput');
  const messageEl = document.getElementById('formMessage');

  function setMessage(text, type) {
    if (!messageEl) return;
    messageEl.textContent = text;
    messageEl.className = `form-message ${type || ''}`.trim();
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  if (form && emailInput) {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const email = emailInput.value.trim();

      if (!isValidEmail(email)) {
        setMessage('Please enter a valid email address.', 'error');
        emailInput.focus();
        return;
      }

      try {
        const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        if (Array.isArray(existing) && existing.includes(email.toLowerCase())) {
          setMessage('You are already on the early access list.', 'success');
          return;
        }
        const updated = Array.isArray(existing) ? [...existing, email.toLowerCase()] : [email.toLowerCase()];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage restrictions in private browsing
      }

      emailInput.value = '';
      setMessage('Thank you! We will notify you as soon as Admission Scholar launches.', 'success');
    });
  }
})();
