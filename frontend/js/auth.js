/* Shared helpers for every page: API calls, navigation bar, dialogs, toasts,
   and the login / register forms. Loaded first on every page. */
(function () {
  'use strict';

  const BS = (window.BlogSpace = window.BlogSpace || {});
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  // ---------- Small helpers ----------
  // Creates an element. Text is always added with textContent, so it can never run as HTML.
  BS.el = function (tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  BS.formatDate = function (value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  };

  // True when a post was edited after it was created.
  // (The database sets updated_at equal to created_at on creation, and changes it on every edit.)
  BS.wasEdited = function (post) {
    return new Date(post.updated_at).getTime() > new Date(post.created_at).getTime();
  };

  BS.getIdParam = function () {
    const id = new URLSearchParams(location.search).get('id');
    return id && /^\d+$/.test(id) ? Number(id) : null;
  };

  BS.toast = function (message, isError) {
    const box = BS.el('div', 'toast' + (isError ? ' error' : ''), message);
    box.setAttribute('role', 'status');
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 3200);
  };

  // Shows a loading / empty / error box inside a container.
  BS.showState = function (container, title, text, options) {
    options = options || {};
    container.textContent = '';
    const box = BS.el('div', 'state');
    if (options.spinner) box.appendChild(BS.el('div', 'spinner'));
    box.appendChild(BS.el('h3', '', title));
    if (text) box.appendChild(BS.el('p', '', text));
    if (options.linkText) {
      const link = BS.el('a', 'btn btn-primary', options.linkText);
      link.href = options.linkHref;
      box.appendChild(link);
    }
    container.appendChild(box);
  };

  // Talks to the backend. Always uses relative URLs such as /api/posts.
  BS.api = async function (url, options) {
    const opts = Object.assign({ credentials: 'same-origin', headers: {} }, options);
    if (opts.body && typeof opts.body !== 'string') {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(opts.body);
    }
    let res;
    try {
      res = await fetch(url, opts);
    } catch (e) {
      const err = new Error('Cannot reach the server. Check your connection and try again.');
      err.status = 0;
      throw err;
    }
    let data = {};
    try { data = await res.json(); } catch (e) { /* empty body */ }
    if (!res.ok) {
      const err = new Error(data.error || 'Something went wrong. Please try again.');
      err.status = res.status;
      throw err;
    }
    return data;
  };

  // A small "Are you sure?" dialog. Resolves to true (confirmed) or false (cancelled).
  BS.confirmDialog = function (title, text, confirmLabel) {
    return new Promise((resolve) => {
      const lastFocus = document.activeElement;
      const backdrop = BS.el('div', 'modal-backdrop');
      const modal = BS.el('div', 'modal');
      modal.setAttribute('role', 'alertdialog');
      modal.setAttribute('aria-modal', 'true');
      modal.appendChild(BS.el('h2', '', title));
      modal.appendChild(BS.el('p', '', text));
      const actions = BS.el('div', 'modal-actions');
      const cancel = BS.el('button', 'btn btn-secondary', 'Cancel');
      cancel.type = 'button';
      const confirm = BS.el('button', 'btn btn-danger', confirmLabel || 'Delete');
      confirm.type = 'button';
      actions.append(cancel, confirm);
      modal.appendChild(actions);
      backdrop.appendChild(modal);

      function close(result) {
        document.removeEventListener('keydown', onKey);
        backdrop.remove();
        document.body.style.overflow = '';
        if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
        resolve(result);
      }
      function onKey(e) { if (e.key === 'Escape') close(false); }
      cancel.addEventListener('click', () => close(false));
      confirm.addEventListener('click', () => close(true));
      backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(false); });
      document.addEventListener('keydown', onKey);
      document.body.appendChild(backdrop);
      document.body.style.overflow = 'hidden';
      cancel.focus();
    });
  };

  // ---------- Current user + navigation bar ----------
  BS.userPromise = BS.api('/api/auth/me').then((d) => d.user).catch(() => null);

  // Sends visitors who are not logged in to the login page, then back here afterwards.
  BS.requireLogin = async function () {
    const user = await BS.userPromise;
    if (!user) {
      const page = location.pathname.split('/').pop() || 'index.html';
      location.replace('login.html?next=' + encodeURIComponent(page + location.search));
    }
    return user;
  };

  function renderNav(user) {
    const nav = document.getElementById('navbar');
    if (!nav) return;
    const page = location.pathname.split('/').pop() || 'index.html';
    nav.textContent = '';

    const brand = BS.el('a', 'brand');
    brand.href = 'index.html';
    brand.append('Blog', BS.el('span', '', 'Space'));

    const toggle = BS.el('button', 'menu-toggle', 'Menu');
    toggle.type = 'button';
    toggle.setAttribute('aria-expanded', 'false');

    const links = BS.el('div', 'nav-links');
    function addLink(href, label) {
      const a = BS.el('a', page === href ? 'active' : '', label);
      a.href = href;
      links.appendChild(a);
    }
    addLink('index.html', 'Home');
    if (user) {
      addLink('create-post.html', 'Write a post');
      addLink('profile.html', 'My profile');
    }
    links.appendChild(BS.el('span', 'nav-spacer'));

    if (user) {
      links.appendChild(BS.el('span', 'nav-user', 'Hi, ' + user.name));
      const out = BS.el('button', 'link-btn', 'Log out');
      out.type = 'button';
      out.addEventListener('click', async () => {
        try { await BS.api('/api/auth/logout', { method: 'POST' }); } catch (e) { /* ignore */ }
        location.replace('login.html');
      });
      links.appendChild(out);
    } else {
      addLink('login.html', 'Log in');
      addLink('register.html', 'Register');
    }

    toggle.addEventListener('click', () => {
      const open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    nav.append(brand, toggle, links);
  }

  // ---------- Login & register forms ----------
  function setFieldError(input, message) {
    const err = document.getElementById(input.id + 'Error');
    if (err) err.textContent = message || '';
    input.classList.toggle('invalid', Boolean(message));
  }

  // Where to go after logging in. Only plain page names are allowed (no outside links).
  function nextPage() {
    const next = new URLSearchParams(location.search).get('next');
    return next && /^[a-z-]+\.html(\?id=\d+)?$/.test(next) ? next : 'index.html';
  }

  function passwordProblem(pw) {
    if (pw.length < 8) return 'Use at least 8 characters.';
    if (pw.length > 72) return 'Use 72 characters or fewer.';
    if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return 'Include at least one letter and one number.';
    return '';
  }

  function showFormError(message) {
    const box = document.getElementById('formAlert');
    box.textContent = message;
    box.hidden = false;
  }

  function initLogin(form) {
    const email = document.getElementById('email');
    const password = document.getElementById('password');
    const button = form.querySelector('button[type="submit"]');
    BS.userPromise.then((user) => { if (user) location.replace(nextPage()); });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      document.getElementById('formAlert').hidden = true;
      let ok = true;
      setFieldError(email, ''); setFieldError(password, '');
      if (!EMAIL_RE.test(email.value.trim())) { setFieldError(email, 'Enter a valid email address.'); ok = false; }
      if (!password.value) { setFieldError(password, 'Enter your password.'); ok = false; }
      if (!ok) return;
      button.disabled = true; button.textContent = 'Logging in...';
      try {
        await BS.api('/api/auth/login', { method: 'POST', body: { email: email.value.trim(), password: password.value } });
        location.replace(nextPage());
      } catch (err) {
        showFormError(err.message);
        button.disabled = false; button.textContent = 'Log in';
      }
    });
  }

  function initRegister(form) {
    const name = document.getElementById('name');
    const email = document.getElementById('email');
    const password = document.getElementById('password');
    const confirm = document.getElementById('confirmPassword');
    const button = form.querySelector('button[type="submit"]');
    BS.userPromise.then((user) => { if (user) location.replace('index.html'); });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      document.getElementById('formAlert').hidden = true;
      let ok = true;
      [name, email, password, confirm].forEach((i) => setFieldError(i, ''));
      const nameValue = name.value.trim();
      if (nameValue.length < 2 || nameValue.length > 100) { setFieldError(name, 'Enter your name (2 to 100 characters).'); ok = false; }
      if (!EMAIL_RE.test(email.value.trim())) { setFieldError(email, 'Enter a valid email address.'); ok = false; }
      const problem = passwordProblem(password.value);
      if (problem) { setFieldError(password, problem); ok = false; }
      if (confirm.value !== password.value) { setFieldError(confirm, 'Passwords do not match.'); ok = false; }
      if (!ok) return;
      button.disabled = true; button.textContent = 'Creating account...';
      try {
        await BS.api('/api/auth/register', {
          method: 'POST',
          body: { name: nameValue, email: email.value.trim(), password: password.value, confirmPassword: confirm.value }
        });
        location.replace('index.html');
      } catch (err) {
        showFormError(err.message);
        button.disabled = false; button.textContent = 'Create account';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    BS.userPromise.then(renderNav);
    const login = document.getElementById('loginForm');
    const register = document.getElementById('registerForm');
    if (login) initLogin(login);
    if (register) initRegister(register);
  });
})();
