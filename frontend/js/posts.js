/* Post lists (home page) and the create / edit post form.
   It also provides BlogSpace.buildPostCard and BlogSpace.deletePost, which the profile page reuses. */
(function () {
  'use strict';
  const BS = window.BlogSpace;
  const $ = (id) => document.getElementById(id);
  const TITLE_MAX = 200;
  const CONTENT_MAX = 20000;

  function commentLabel(count) {
    if (count === 0) return 'No comments yet';
    return count === 1 ? '1 comment' : count + ' comments';
  }

  // Builds one post card. options.owner shows Edit / Delete buttons; options.onDelete(post) is called on Delete.
  BS.buildPostCard = function (post, options) {
    options = options || {};
    const card = BS.el('article', 'card post-card');

    const title = BS.el('h2');
    const link = BS.el('a', '', post.title);
    link.href = 'post.html?id=' + post.id;
    title.appendChild(link);
    card.appendChild(title);

    let metaText = 'By ' + post.author_name + ' \u2022 ' + BS.formatDate(post.created_at);
    if (BS.wasEdited(post)) metaText += ' \u2022 edited';
    card.appendChild(BS.el('div', 'meta', metaText));

    card.appendChild(BS.el('p', 'excerpt', post.excerpt + (post.is_truncated ? '\u2026' : '')));

    const footer = BS.el('div', 'card-footer');
    footer.appendChild(BS.el('span', '', commentLabel(post.comment_count)));
    const actions = BS.el('div', 'card-actions');
    const read = BS.el('a', 'btn btn-secondary btn-sm', 'Read more');
    read.href = 'post.html?id=' + post.id;
    actions.appendChild(read);
    if (options.owner) {
      const edit = BS.el('a', 'btn btn-secondary btn-sm', 'Edit');
      edit.href = 'edit-post.html?id=' + post.id;
      edit.setAttribute('aria-label', 'Edit post: ' + post.title);
      const del = BS.el('button', 'btn btn-secondary btn-sm', 'Delete');
      del.type = 'button';
      del.setAttribute('aria-label', 'Delete post: ' + post.title);
      del.addEventListener('click', () => options.onDelete && options.onDelete(post));
      actions.append(edit, del);
    }
    footer.appendChild(actions);
    card.appendChild(footer);
    return card;
  };

  // Asks for confirmation, then deletes the post. Resolves to true when it was deleted.
  BS.deletePost = async function (post) {
    const sure = await BS.confirmDialog('Delete this post?', '"' + post.title + '" and all of its comments will be removed for good.', 'Delete post');
    if (!sure) return false;
    try {
      await BS.api('/api/posts/' + post.id, { method: 'DELETE' });
      BS.toast('Post deleted.');
      return true;
    } catch (err) {
      BS.toast(err.message, true);
      return false;
    }
  };

  // ---------- Home page ----------
  async function initHome(container) {
    const user = await BS.userPromise;
    const actions = $('homeActions');
    if (actions) {
      const a = BS.el('a', 'btn btn-primary', user ? 'Write a post' : 'Join BlogSpace');
      a.href = user ? 'create-post.html' : 'register.html';
      actions.appendChild(a);
    }
    BS.showState(container, 'Loading posts...', '', { spinner: true });
    try {
      const { posts } = await BS.api('/api/posts');
      if (posts.length === 0) {
        BS.showState(container, 'No posts yet', 'Be the first to share something.', {
          linkText: user ? 'Write the first post' : 'Create an account',
          linkHref: user ? 'create-post.html' : 'register.html'
        });
        return;
      }
      container.textContent = '';
      posts.forEach((p) => container.appendChild(BS.buildPostCard(p, { owner: Boolean(user) && p.user_id === user.id, onDelete: async (post) => { if (await BS.deletePost(post)) initHome(container); } })));
    } catch (err) {
      BS.showState(container, 'Could not load posts', err.message);
    }
  }

  // ---------- Create / edit form ----------
  function setError(input, message) {
    $(input.id + 'Error').textContent = message || '';
    input.classList.toggle('invalid', Boolean(message));
  }

  async function initForm(form) {
    const mode = form.dataset.mode; // "create" or "edit"
    const state = $('formState');
    const titleInput = $('postTitle');
    const contentInput = $('postContent');
    const alertBox = $('formAlert');
    const save = $('savePost');

    const user = await BS.requireLogin();
    if (!user) return;

    let postId = null;
    if (mode === 'edit') {
      postId = BS.getIdParam();
      if (!postId) {
        BS.showState(state, 'Post not found', 'The link is missing a post number.', { linkText: 'Back to home', linkHref: 'index.html' });
        return;
      }
      BS.showState(state, 'Loading post...', '', { spinner: true });
      try {
        const { post } = await BS.api('/api/posts/' + postId);
        if (post.user_id !== user.id) {
          BS.showState(state, 'Not allowed', 'You can only edit your own posts.', { linkText: 'Back to home', linkHref: 'index.html' });
          return;
        }
        titleInput.value = post.title;
        contentInput.value = post.content;
      } catch (err) {
        BS.showState(state, err.status === 404 ? 'Post not found' : 'Could not load the post', err.message, { linkText: 'Back to home', linkHref: 'index.html' });
        return;
      }
    }
    state.textContent = '';
    form.hidden = false;

    const titleCount = $('titleCount');
    const contentCount = $('contentCount');
    function updateCounters() {
      titleCount.textContent = titleInput.value.length + ' / ' + TITLE_MAX;
      contentCount.textContent = contentInput.value.length + ' / ' + CONTENT_MAX;
    }
    titleInput.addEventListener('input', updateCounters);
    contentInput.addEventListener('input', updateCounters);
    updateCounters();
    titleInput.focus();

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      alertBox.hidden = true;
      setError(titleInput, ''); setError(contentInput, '');
      const title = titleInput.value.trim();
      const content = contentInput.value.trim();
      let ok = true;
      if (!title) { setError(titleInput, 'Enter a title for your post.'); ok = false; }
      else if (title.length > TITLE_MAX) { setError(titleInput, 'Title must be ' + TITLE_MAX + ' characters or fewer.'); ok = false; }
      if (!content) { setError(contentInput, 'Write something before publishing.'); ok = false; }
      else if (content.length > CONTENT_MAX) { setError(contentInput, 'Content must be ' + CONTENT_MAX + ' characters or fewer.'); ok = false; }
      if (!ok) return;

      save.disabled = true;
      save.textContent = mode === 'edit' ? 'Saving...' : 'Publishing...';
      try {
        const { post } = mode === 'edit'
          ? await BS.api('/api/posts/' + postId, { method: 'PUT', body: { title, content } })
          : await BS.api('/api/posts', { method: 'POST', body: { title, content } });
        location.replace('post.html?id=' + post.id);
      } catch (err) {
        if (err.status === 401) { location.replace('login.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search)); return; }
        alertBox.textContent = err.message;
        alertBox.hidden = false;
        save.disabled = false;
        save.textContent = mode === 'edit' ? 'Save changes' : 'Publish post';
      }
    });
  }

  const postsContainer = $('postsContainer');
  if (postsContainer) initHome(postsContainer);
  const postForm = $('postForm');
  if (postForm) initForm(postForm);
})();
