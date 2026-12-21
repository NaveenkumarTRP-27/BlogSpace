# BlogSpace – Blog Platform with Comments

A simple blogging website built for the **Thiranex internship task**. Users can register, log in, write blog posts, edit and delete their own posts, and comment on posts written by other people.

## Technologies used

- **Frontend:** HTML5, CSS3, JavaScript (no frameworks)
- **Backend:** Node.js, Express.js
- **Database:** MySQL / MariaDB (`mysql2` package)
- **Authentication:** `express-session` + password hashing with `bcryptjs` (a pure-JavaScript version of bcrypt that installs on Windows without extra build tools)
- **Tools:** VS Code, XAMPP, Git, GitHub

## Main features

- Register, log in and log out (passwords are hashed; duplicate emails are blocked)
- Home page listing all published posts (newest first) with author, date and comment count
- Create a post; edit and delete **only your own** posts
- Post page with the full text, author and date
- Comments under every post: logged-in users can add comments (empty comments are rejected) and delete **only their own** comments
- Profile page showing your name and your own posts, with a log out button
- Deleting a post also deletes its comments (`ON DELETE CASCADE`)
- Safe by design: SQL queries are parameterised, all user text is shown with `textContent`, and ownership is checked on the server for every edit and delete

## Project folder structure

```
BlogSpace/
├── frontend/
│   ├── index.html          Home page: all posts
│   ├── login.html
│   ├── register.html
│   ├── create-post.html
│   ├── post.html           One post + its comments
│   ├── edit-post.html
│   ├── profile.html        Your own posts
│   ├── css/style.css
│   └── js/
│       ├── auth.js         Shared helpers, navigation bar, login/register forms
│       ├── posts.js        Post list, create/edit form, post cards
│       ├── post-details.js Single post page
│       ├── comments.js     Comments list, add and delete
│       └── profile.js
├── backend/
│   ├── server.js
│   ├── db.js
│   ├── routes/             authRoutes.js, postRoutes.js, commentRoutes.js, userRoutes.js
│   ├── middleware/         authMiddleware.js
│   ├── package.json
│   └── .env.example
├── database/blogspace.sql
├── .gitignore
└── README.md
```

## Prerequisites

1. **Node.js** 17 or newer – https://nodejs.org (check with `node -v`)
2. **XAMPP** – https://www.apachefriends.org (provides MySQL/MariaDB and phpMyAdmin)
3. **VS Code** – https://code.visualstudio.com

## Database setup

1. Open the **XAMPP Control Panel** and start **MySQL**.
2. Open http://localhost/phpmyadmin
3. Click **Import** → **Choose file** → select `database/blogspace.sql` → click **Import**.

This creates the database `blogspace_db` with the tables `users`, `posts` and `comments`. (The file is safe to import again; it only creates what is missing.)

Command-line alternative (from the project folder):

```bash
mysql -u root -p < database/blogspace.sql
```

### Tables and relationships

| Table | Important columns | Relationships |
|-------|-------------------|---------------|
| `users` | id, name, email (unique), password (hash), created_at | – |
| `posts` | id, user_id, title, content, created_at, updated_at | `user_id` → `users.id` (`ON DELETE CASCADE`) |
| `comments` | id, post_id, user_id, content, created_at | `post_id` → `posts.id` and `user_id` → `users.id` (both `ON DELETE CASCADE`) |

## How to configure `.env`

1. Open the project in VS Code (**File → Open Folder → BlogSpace**).
2. In the `backend` folder, copy `.env.example` to a new file named `.env`:
   ```bash
   # Windows (Command Prompt)
   copy .env.example .env
   # macOS / Linux
   cp .env.example .env
   ```
3. Edit `.env`:
   ```
   PORT=3000
   NODE_ENV=development
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=            <- empty on a default XAMPP install
   DB_NAME=blogspace_db
   SESSION_SECRET=any_long_random_text
   ```
   Create a good secret with:
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

The real `.env` file is listed in `.gitignore`, so it is never uploaded to GitHub.

## How to install dependencies

Open the VS Code terminal (**Terminal → New Terminal**) and run:

```bash
cd backend
npm install
```

## How to run the project

```bash
npm start
```

You should see:

```
Connected to the database.
BlogSpace is running at http://localhost:3000
```

(`npm run dev` restarts the server automatically when you change a file.)
If you see "Could not connect to the database", make sure MySQL is started in XAMPP and the `DB_*` values in `.env` are correct.

## How to access the website

Open **http://localhost:3000** in your browser. The same address serves the website and the API.

## Example: register and log in

1. Click **Register**.
2. Fill in the form, for example:
   - Name: `Asha Kumar`
   - Email: `asha@example.com`
   - Password: `asha12345` (at least 8 characters, with a letter and a number)
   - Confirm password: `asha12345`
3. Click **Create account**. You are logged in and taken to the home page.
4. Click **Write a post**, enter a title and some content, and click **Publish post**.
5. Click **Log out** in the menu. To come back later, click **Log in** and enter the same email and password.

To try comments, register a second account (for example `ravi@example.com`), open Asha's post and add a comment.

## API summary

| Method | Endpoint | Who | Purpose |
|--------|----------|-----|---------|
| POST | `/api/auth/register` | Anyone | Create an account |
| POST | `/api/auth/login` | Anyone | Log in |
| POST | `/api/auth/logout` | Anyone | Log out |
| GET | `/api/auth/me` | Logged in | Current user |
| GET | `/api/posts` | Anyone | All posts (with a short excerpt) |
| GET | `/api/posts/:id` | Anyone | One full post |
| POST | `/api/posts` | Logged in | Create a post (`title`, `content`) |
| PUT | `/api/posts/:id` | Post author | Edit a post |
| DELETE | `/api/posts/:id` | Post author | Delete a post and its comments |
| GET | `/api/posts/:id/comments` | Anyone | Comments of a post |
| POST | `/api/posts/:id/comments` | Logged in | Add a comment (`content`) |
| DELETE | `/api/comments/:id` | Comment author | Delete a comment |
| GET | `/api/users/me/posts` | Logged in | Your own posts |

Error codes you may see: `400` invalid input, `401` not logged in, `403` not your post/comment, `404` not found, `409` email already registered.

## Security notes for deployment

- Set `NODE_ENV=production` (secure cookies) and serve the site over HTTPS.
- Use a long random `SESSION_SECRET` and a dedicated database user instead of `root`.
- The default in-memory session store is meant for development; use a persistent store such as `express-mysql-session` in production.
- Add rate limiting to login/register (for example `express-rate-limit`) and run `npm audit` regularly.

## Possible improvements

Draft posts, categories or tags, search, pagination, editing comments, and profile pictures.
