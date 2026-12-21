/* Single post page: shows the post, and Edit / Delete buttons for its author.
   When the post has loaded it saves it as BlogSpace.loadedPost and announces "post:loaded"
   so comments.js can load the comments. */
(function () {
  'use strict';
  const BS = window.BlogSpace;
  const container = document.getElementById('postContainer');

  async function init() {
    const id = BS.getIdParam();
    if (!id) {
      BS.showState(container, 'Post not found', 'The link is missing a post number.', { linkText: 'Back to home', linkHref: 'index.html' });
      return;
    }
    BS.showState(container, 'Loading post...', '', { spinner: true });

    let post;
    try {
      ({ post } = await BS.api('/api/posts/' + id));
    } catch (err) {
      BS.showState(container, err.status === 404 ? 'Post not found' : 'Could not load the post', err.message, { linkText: 'Back to home', linkHref: 'index.html' });
      return;
    }
    const user = await BS.userPromise;

    document.title = post.title + ' - BlogSpace';
    container.textContent = '';
    const article = BS.el('article', 'card post-full');
    article.appendChild(BS.el('h1', '', post.title));
    let metaText = 'By ' + post.author_name + ' \u2022 ' + BS.formatDate(post.created_at);
    if (BS.wasEdited(post)) metaText += ' \u2022 edited ' + BS.formatDate(post.updated_at);
    article.appendChild(BS.el('div', 'meta', metaText));
    article.appendChild(BS.el('div', 'post-content', post.content)); // textContent: safe for any user text

    if (user && user.id === post.user_id) {
      const actions = BS.el('div', 'post-owner-actions');
      const edit = BS.el('a', 'btn btn-secondary', 'Edit post');
      edit.href = 'edit-post.html?id=' + post.id;
      const del = BS.el('button', 'btn btn-secondary', 'Delete post');
      del.type = 'button';
      del.addEventListener('click', async () => {
        if (await BS.deletePost(post)) location.replace('profile.html');
      });
      actions.append(edit, del);
      article.appendChild(actions);
    }
    container.appendChild(article);
    // comments.js may not have loaded yet, so keep the post where it can find it, and also announce it.
    BS.loadedPost = post;
    document.dispatchEvent(new CustomEvent('post:loaded', { detail: { post } }));
  }

  init();
})();
