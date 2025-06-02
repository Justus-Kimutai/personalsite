# personalsite
Personal website

## Blog Server Backend

A separate `/blog_server/` directory will contain a Flask-based backend for blog management. It will provide endpoints for creating, listing, and serving blog posts (stored as Markdown files) and allow setting a default blog post. The backend will be password-protected for admin actions and is intended to be hosted separately (e.g., on Render). The static site will interact with it via HTTP endpoints.
