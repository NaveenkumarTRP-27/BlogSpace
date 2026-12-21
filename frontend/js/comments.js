/* Comments under a post: list, add (logged-in users) and delete (own comments only). */
(function () {
  'use strict';
  const BS = window.BlogSpace;
  const $ = (id) => document.getElementById(id);
  const COMMENT_MAX = 1000;

  // Start once the post is known. Either this script loads first (we wait for the event)
  // or post-details.js finished first (the post is already saved in BS.loadedPost).
  let started = false;
  function begin(post) {
    if (started) return;
    started = true;
    start(post);
  }
  document.addEventListener('post:loaded', (e) => begin(e.detail.post));
  if (BS.loadedPost) begin(BS.loadedPost);

  async function start(post) {
    const user = await BS.userPromise;
    const section = $('commentsSection');
    section.hidden = false;
    const heading = $('commentsHeading');
    const formBox = $('commentFormBox');
    const list = $('commentList');

    // ----- form (or a "log in" prompt) -----
    formBox.textContent = '';
    if (user) {
      const form = BS.el('form', 'comment-form');
      form.noValidate = true;
      const field = BS.el('div', 'field');
      const label = BS.el('label', '', 'Add a comment');
      label.htmlFor = 'commentContent';
      const input = BS.el('textarea', 'textarea');
      input.id = 'commentContent';
      input.maxLength = COMMENT_MAX;
      input.placeholder = 'Share your thoughts...';
      const count = BS.el('div', 'counter', '0 / ' + COMMENT_MAX);
      const error = BS.el('div', 'field-error');
      error.id = 'commentError';
      field.append(label, input, count, error);
      const button = BS.el('button', 'btn btn-primary', 'Post comment');
      button.type = 'submit';
      form.append(field, button);
      formBox.appendChild(form);

      input.addEventListener('input', () => { count.textContent = input.value.length + ' / ' + COMMENT_MAX; });
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        error.textContent = '';
        input.classList.remove('invalid');
        const content = input.value.trim();
        if (!content) {
          error.textContent = 'Comment cannot be empty.';
          input.classList.add('invalid');
          return;
        }
        button.disabled = true;
        try {
          await BS.api('/api/posts/' + post.id + '/comments', { method: 'POST', body: { content } });
          input.value = '';
          count.textContent = '0 / ' + COMMENT_MAX;
          BS.toast('Comment added.');
          await loadComments();
        } catch (err) {
          error.textContent = err.message;
          input.classList.add('invalid');
        } finally {
          button.disabled = false;
        }
      });
    } else {
      const prompt = BS.el('div', 'login-prompt');
      const link = BS.el('a', '', 'Log in');
      link.href = 'login.html?next=' + encodeURIComponent('post.html?id=' + post.id);
      prompt.append(link, ' to join the conversation. New here? ');
      const reg = BS.el('a', '', 'Create an account');
      reg.href = 'register.html';
      prompt.append(reg, '.');
      formBox.appendChild(prompt);
    }

    // ----- comment list -----
    function renderComment(comment) {
      const item = BS.el('div', 'comment');
      const head = BS.el('div', 'comment-head');
      const who = BS.el('span', 'comment-author', comment.author_name);
      who.appendChild(BS.el('span', 'comment-date', BS.formatDate(comment.created_at)));
      head.appendChild(who);
      if (user && comment.user_id === user.id) {
        const del = BS.el('button', 'link-delete', 'Delete');
        del.type = 'button';
        del.setAttribute('aria-label', 'Delete your comment');
        del.addEventListener('click', async () => {
          const sure = await BS.confirmDialog('Delete this comment?', 'This cannot be undone.', 'Delete comment');
          if (!sure) return;
          try {
            await BS.api('/api/comments/' + comment.id, { method: 'DELETE' });
            BS.toast('Comment deleted.');
          } catch (err) {
            BS.toast(err.message, true);
          }
          loadComments();
        });
        head.appendChild(del);
      }
      item.appendChild(head);
      item.appendChild(BS.el('p', 'comment-body', comment.content)); // textContent: safe for any user text
      return item;
    }

    async function loadComments() {
      try {
        const { comments } = await BS.api('/api/posts/' + post.id + '/comments');
        heading.textContent = 'Comments (' + comments.length + ')';
        list.textContent = '';
        if (comments.length === 0) {
          list.appendChild(BS.el('p', 'field-hint', 'No comments yet. Be the first to comment.'));
          return;
        }
        comments.forEach((c) => list.appendChild(renderComment(c)));
      } catch (err) {
        list.textContent = '';
        list.appendChild(BS.el('p', 'field-error', 'Could not load comments: ' + err.message));
      }
    }

    heading.textContent = 'Comments';
    list.textContent = '';
    list.appendChild(BS.el('p', 'field-hint', 'Loading comments...'));
    loadComments();
  }
})();
