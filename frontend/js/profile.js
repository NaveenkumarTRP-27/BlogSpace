/* Profile page: the logged-in user's name and their own posts. */
(function () {
  'use strict';
  const BS = window.BlogSpace;
  const container = document.getElementById('profileContainer');

  async function init() {
    const user = await BS.requireLogin();
    if (!user) return;
    BS.showState(container, 'Loading your profile...', '', { spinner: true });

    let posts;
    try {
      ({ posts } = await BS.api('/api/users/me/posts'));
    } catch (err) {
      if (err.status === 401) { location.replace('login.html?next=profile.html'); return; }
      BS.showState(container, 'Could not load your posts', err.message);
      return;
    }

    container.textContent = '';
    const card = BS.el('section', 'card profile-card');
    card.appendChild(BS.el('div', 'avatar', user.name.trim().charAt(0).toUpperCase()));
    const info = BS.el('div', 'profile-info');
    info.appendChild(BS.el('h1', '', user.name));
    info.appendChild(BS.el('div', 'meta', user.email));
    info.appendChild(BS.el('div', '', posts.length === 1 ? '1 published post' : posts.length + ' published posts'));
    card.appendChild(info);
    const actions = BS.el('div', 'profile-actions');
    const write = BS.el('a', 'btn btn-primary', 'Write a post');
    write.href = 'create-post.html';
    const logout = BS.el('button', 'btn btn-secondary', 'Log out');
    logout.type = 'button';
    logout.addEventListener('click', async () => {
      try { await BS.api('/api/auth/logout', { method: 'POST' }); } catch (e) { /* ignore */ }
      location.replace('login.html');
    });
    actions.append(write, logout);
    card.appendChild(actions);
    container.appendChild(card);

    container.appendChild(BS.el('h2', 'section-title', 'My posts'));
    if (posts.length === 0) {
      const empty = BS.el('div');
      BS.showState(empty, 'You have not published anything yet', 'Your posts will appear here.', { linkText: 'Write your first post', linkHref: 'create-post.html' });
      container.appendChild(empty);
      return;
    }
    posts.forEach((p) => container.appendChild(BS.buildPostCard(p, {
      owner: true,
      onDelete: async (post) => { if (await BS.deletePost(post)) init(); }
    })));
  }

  init();
})();
