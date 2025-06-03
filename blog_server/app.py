import os
from flask import Flask, request, jsonify, send_from_directory, abort
from flask import render_template, redirect, url_for
from markdown import markdown
from werkzeug.utils import secure_filename
from datetime import datetime
from dotenv import load_dotenv
from flask_cors import CORS

load_dotenv()

app = Flask(__name__)
CORS(app)  # Enable CORS for all routes

POSTS_DIR = os.path.join(os.path.dirname(__file__), 'posts')
DEFAULT_BLOG_FILE = os.path.join(POSTS_DIR, 'default_blog.txt')
ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD', 'changeme')

# HTML template for new blog posts
HTML_TEMPLATE = '''
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{title}</title>
    <link rel="shortcut icon" href="/images/PersonReading.png" type="image/x-icon">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Roboto:ital,wght@0,100;0,300;0,400;0,700;1,400;1,500&display=swap" rel="stylesheet">
    <style>
        body {{
            background: 
                linear-gradient(135deg, rgba(235, 224, 191, 0.2), rgba(245, 240, 220, 0.2)),
                #fafafa;
            color: #333333;
            font-family: "Roboto", sans-serif;
            margin: 0;
            padding: 2rem 1rem;
            min-height: 100vh;
            display: flex;
            justify-content: center;
            align-items: flex-start;
            overflow-x: hidden;
        }}
        .container {{
            background: #fffefb;
            max-width: 700px;
            width: 90%;
            padding: 3rem 3.5rem;
            border-radius: 14px;
            box-shadow:
                0 8px 24px rgba(178, 136, 0, 0.1),
                0 0 1px rgba(178, 136, 0, 0.06);
            user-select: none;
            text-align: left;
            line-height: 1.65;
            transition: box-shadow 0.3s ease;
        }}
        .container:hover {{
            box-shadow:
                0 12px 36px rgba(178, 136, 0, 0.15),
                0 0 2px rgba(178, 136, 0, 0.1);
        }}
        .header {{
            font-size: 2.4rem;
            font-weight: 700;
            margin-bottom: 0;
            color: #b28800;
            letter-spacing: 1.2px;
            text-shadow: 0 0 3px rgba(178, 136, 0, 0.3);
            min-height: 3.5rem;
            white-space: pre-wrap;
            position: relative;
        }}
        .text {{
            font-size: 1.15rem;
            font-weight: 400;
            color: #4a4a4a;
            margin-bottom: 2.5rem;
            min-height: 9rem;
            white-space: pre-wrap;
            text-indent: 0;
        }}
        .footer {{
            font-size: 1rem;
            font-weight: 300;
            color: #7a6d00;
            letter-spacing: 1.1px;
            text-transform: uppercase;
            border-top: 1px solid #b2880033;
            padding-top: 1.2rem;
            user-select: none;
            min-height: 1.5rem;
            white-space: pre-wrap;
        }}
        @media (max-width: 600px) {{
            body {{
                padding: 1.5rem 1rem;
                align-items: flex-start;
            }}
            .container {{
                padding: 2rem 2rem;
                max-width: 100%;
            }}
            .header {{
                font-size: 2rem;
                min-height: 3rem;
            }}
            .text {{
                font-size: 1rem;
                min-height: 7rem;
            }}
            .footer {{
                font-size: 0.9rem;
            }}
        }}
    </style>
</head>
<body>
    <div class="container" role="main" aria-label="{title} reading">
        <h2 class="header" aria-live="polite">{title}</h2>
        <p class="text" aria-live="polite">{body}</p>
        <p class="footer" aria-live="polite">{date}<br>Shalom, Have a Blessed Day</p>
    </div>
</body>
</html>
'''

# Ensure posts directory exists
def ensure_dir(path):
    if not os.path.exists(path):
        os.makedirs(path)

ensure_dir(POSTS_DIR)

def list_posts():
    posts = []
    for root, dirs, files in os.walk(POSTS_DIR):
        for file in files:
            if file.endswith('.html'):
                rel_dir = os.path.relpath(root, POSTS_DIR)
                rel_file = os.path.join(rel_dir, file) if rel_dir != '.' else file
                posts.append(rel_file.replace('\\', '/'))
    return posts

def get_post_metadata(filepath):
    meta = {'title': '', 'date': ''}
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
            # Extract title and date from the HTML
            import re
            title_match = re.search(r'<title>(.*?)</title>', content)
            if title_match:
                meta['title'] = title_match.group(1)
            date_match = re.search(r'const footerText = `(.*?)`', content)
            if date_match:
                meta['date'] = date_match.group(1)
    except Exception:
        pass
    return meta

@app.route('/posts', methods=['GET'])
def api_list_posts():
    posts = list_posts()
    post_list = []
    for post in posts:
        path = os.path.join(POSTS_DIR, post)
        meta = get_post_metadata(path)
        post_list.append({'path': post, 'title': meta['title'], 'date': meta['date']})
    return jsonify(post_list)

@app.route('/posts/<path:post_path>', methods=['GET'])
def api_get_post(post_path):
    abs_path = os.path.join(POSTS_DIR, post_path)
    if not os.path.isfile(abs_path):
        abort(404)
    with open(abs_path, 'r', encoding='utf-8') as f:
        content = f.read()
    meta = get_post_metadata(abs_path)
    return jsonify({'title': meta['title'], 'date': meta['date'], 'content': content, 'raw': content})

@app.route('/posts', methods=['POST'])
def api_create_post():
    data = request.json
    password = data.get('password')
    if password != ADMIN_PASSWORD:
        return jsonify({'error': 'Unauthorized'}), 401
    title = data.get('title')
    body = data.get('content')
    date = data.get('date') or datetime.now().strftime('%Y-%m-%d')
    folder = data.get('folder', '')
    filename = secure_filename(title.replace(' ', '_').lower()) + '.html'
    save_dir = os.path.join(POSTS_DIR, folder)
    ensure_dir(save_dir)
    file_path = os.path.join(save_dir, filename)
    html_content = HTML_TEMPLATE.format(title=title, body=body, date=date)
    with open(file_path, 'w', encoding='utf-8') as f:
        f.write(html_content)

    # --- Update _redirects file ---
    # Compute the pretty URL and the actual file path
    rel_post_path = os.path.relpath(file_path, POSTS_DIR).replace('\\', '/').replace('\\', '/')
    pretty_url = f"/blog/{rel_post_path[:-5]}"  # remove .html
    actual_url = f"/blog_server/posts/{rel_post_path}"
    redirects_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '_redirects'))
    # Read existing redirects
    try:
        with open(redirects_path, 'r', encoding='utf-8') as f:
            lines = f.read().splitlines()
    except FileNotFoundError:
        lines = []
    redirect_line = f"{pretty_url} {actual_url} 200"
    if redirect_line not in lines:
        lines.append(redirect_line)
        with open(redirects_path, 'w', encoding='utf-8') as f:
            f.write('\n'.join(lines) + '\n')
    # --- End update _redirects ---

    return jsonify({'message': 'Post created', 'path': rel_post_path})

@app.route('/posts/default', methods=['GET'])
def api_get_default_post():
    if not os.path.isfile(DEFAULT_BLOG_FILE):
        return jsonify({'error': 'No default blog set'}), 404
    with open(DEFAULT_BLOG_FILE, 'r', encoding='utf-8') as f:
        default_path = f.read().strip()
    return api_get_post(default_path)

@app.route('/posts/default', methods=['POST'])
def api_set_default_post():
    data = request.json
    password = data.get('password')
    if password != ADMIN_PASSWORD:
        return jsonify({'error': 'Unauthorized'}), 401
    post_path = data.get('path')
    abs_path = os.path.join(POSTS_DIR, post_path)
    if not os.path.isfile(abs_path):
        return jsonify({'error': 'Post not found'}), 404
    with open(DEFAULT_BLOG_FILE, 'w', encoding='utf-8') as f:
        f.write(post_path)
    return jsonify({'message': 'Default blog set', 'path': post_path})

@app.route('/folders', methods=['GET'])
def api_list_folders():
    folders = []
    for root, dirs, files in os.walk(POSTS_DIR):
        rel_dir = os.path.relpath(root, POSTS_DIR)
        if rel_dir != '.' and not rel_dir.startswith('.'):
            folders.append(rel_dir.replace('\\', '/'))
    return jsonify(folders)

if __name__ == '__main__':
    # Bind to 0.0.0.0 and use the port from the environment variable
    port = int(os.environ.get("PORT", 5000))  # Get port from Render environment
    app.run(host="0.0.0.0", port=port, debug=False)  # Debug False for production
