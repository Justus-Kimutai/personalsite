# Blog Server Backend

This is a Flask backend for managing blog posts for your static site. It allows you to create, list, and serve blog posts (stored as Markdown files) and set a default blog post. Admin actions are password-protected.

## Setup

1. Install dependencies:
   ```
   pip install -r requirements.txt
   ```
2. Copy `.env.example` to `.env` and set your admin password:
   ```
   ADMIN_PASSWORD=yourpassword
   ```
3. Run the server:
   ```
   python app.py
   ```

## Endpoints

- `GET /posts` — List all blog posts
- `POST /posts` — Create a new post (admin only)
- `GET /posts/<path>` — Get a specific post
- `GET /posts/default` — Get the default blog post
- `POST /posts/default` — Set the default blog post (admin only)
- `GET /folders` — List all folders in posts

## Blog Post Format

Posts are saved as Markdown files with metadata at the top:

```
Title: My Blog Title
Date: 2024-06-09

This is the content in markdown...
```

## Deployment

Host this backend separately (e.g., on Render). Use the endpoint URLs in your static site to fetch and manage blog posts. 