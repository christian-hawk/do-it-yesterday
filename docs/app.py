import os
import markdown
from fastapi import FastAPI, HTTPException, Depends, Request, Response, Query
from fastapi.responses import HTMLResponse, FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pathlib import Path
import re
from bs4 import BeautifulSoup
import json
from typing import List, Dict, Optional, Any

# Configure base dirs
BASE_DIR = Path(__file__).resolve().parent
DOCS_DIR = BASE_DIR / "markdown"
TEMPLATES_DIR = BASE_DIR / "templates"
STATIC_DIR = BASE_DIR / "static"

# Initialize FastAPI
app = FastAPI(title="Markdown Docs Viewer")

# Configure templates
templates = Jinja2Templates(directory=str(TEMPLATES_DIR))

# Mount static files directory
try:
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
except Exception as e:
    print(f"Error mounting static directory: {e}")
MARKDOWN_EXTENSIONS = [
    'tables', 'fenced_code', 'codehilite', 'toc', 'attr_list',
    'md_in_html', 'nl2br', 'sane_lists'
]

# Cache for navigation structure
navigation_cache = None

def build_navigation():
    """Build navigation structure from docs directory."""
    global navigation_cache
    
    if navigation_cache:
        return navigation_cache
    
    nav = {"core": [], "modules": [], "data_models": []}
    
    # Process main docs
    print(f"Looking for MD files in: {DOCS_DIR.absolute()}")
    for file in DOCS_DIR.glob('*.md'):
        print(f"Found main file: {file}")
        if file.name not in ['README.md', 'NAVIGATION.md', 'md_viewer_architecture.md', 'main-readme.md']:
            title = get_title_from_file(file)
            nav["core"].append({
                "title": title,
                "path": str(file.relative_to(DOCS_DIR))
            })
    
    # Process modules
    modules_dir = DOCS_DIR / 'modules'
    if modules_dir.exists():
        print(f"Modules dir exists: {modules_dir}")
        for file in modules_dir.glob('*.md'):
            print(f"Found module file: {file}")
            if file.name != 'NAVIGATION.md':
                title = get_title_from_file(file)
                file_rel_path = str(file.relative_to(DOCS_DIR))
                print(f"Adding module: {title} at path {file_rel_path}")
                nav["modules"].append({
                    "title": title,
                    "path": file_rel_path
                })
    else:
        print(f"Modules dir does not exist: {modules_dir}")
    
    # Process data models
    data_models_dir = DOCS_DIR / 'data_models'
    if data_models_dir.exists():
        print(f"Data models dir exists: {data_models_dir}")
        for file in data_models_dir.glob('*.md'):
            print(f"Found data model file: {file}")
            title = get_title_from_file(file)
            file_rel_path = str(file.relative_to(DOCS_DIR))
            print(f"Adding data model: {title} at path {file_rel_path}")
            nav["data_models"].append({
                "title": title,
                "path": file_rel_path
            })
    else:
        print(f"Data models dir does not exist: {data_models_dir}")
    
    # Also look for PDF files in data_models
    if data_models_dir.exists():
        for file in data_models_dir.glob('*.pdf'):
            print(f"Found PDF data model: {file}")
            title = file.stem.replace('_', ' ').title()
            file_rel_path = str(file.relative_to(DOCS_DIR))
            print(f"Adding PDF data model: {title} at path {file_rel_path}")
            nav["data_models"].append({
                "title": f"{title} (PDF)",
                "path": file_rel_path
            })
    
    # Sort alphabetically by title
    for section in nav:
        nav[section] = sorted(nav[section], key=lambda x: x["title"])
    
    print(f"Navigation built: {nav}")
    navigation_cache = nav
    return nav

def get_title_from_file(file_path):
    """Extract title from markdown file."""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            content = f.read()
            lines = content.split('\n')
            for line in lines:
                line = line.strip()
                if line.startswith('# '):
                    return line[2:]
            # Use filename as fallback if no title found
            return file_path.stem.replace('_', ' ').title()
    except Exception as e:
        print(f"Error reading title from {file_path}: {e}")
        # Use filename as fallback
        return file_path.stem.replace('_', ' ').title()

def process_markdown(content, file_path):
    """Process markdown content to HTML with necessary transformations."""
    # Convert markdown to HTML
    html = markdown.markdown(content, extensions=MARKDOWN_EXTENSIONS)
    
    # Process with BeautifulSoup for additional transformations
    soup = BeautifulSoup(html, 'html.parser')
    
    # Update relative image URLs
    for img in soup.find_all('img'):
        src = img.get('src')
        if src and not src.startswith(('http://', 'https://', '/')):
            # Calculate relative path from file to image
            file_dir = os.path.dirname(file_path)
            
            # Handle ./ prefix for images
            clean_src = src
            if src.startswith('./'):
                clean_src = src[2:]  # Remove ./ prefix
                
            img_path = os.path.normpath(os.path.join(file_dir, clean_src))
            print(f"Processing relative image: {src} -> {img_path}")
            
            if os.path.exists(img_path):
                print(f"Image file exists: {img_path}")
            else:
                print(f"WARNING: Image file does not exist: {img_path}")
                
            img_rel_path = os.path.relpath(img_path, DOCS_DIR)
            img['src'] = f'/{img_rel_path}'
    
    # Update relative links
    for a in soup.find_all('a'):
        href = a.get('href')
        if href and not href.startswith(('http://', 'https://')):
            # Handle internal links that start with /view/
            if href.startswith('/view/'):
                # These are already in the correct format
                pass
            # Handle internal links that might start with /docs/docs/
            elif href.startswith('/docs/docs/'):
                # Fix incorrect paths
                clean_path = href.replace('/docs/docs/', '')
                a['href'] = f'/view/{clean_path}'
            # If link ends with .md, route to our viewer
            elif href.endswith('.md'):
                # Calculate absolute path
                if not href.startswith('/'):
                    # Handle relative paths with ./ or ../ prefix or without prefix
                    file_dir = os.path.dirname(file_path)
                    # Explicitly strip ./ prefix if it exists (common in module navigation)
                    clean_href = href
                    if href.startswith('./'):
                        clean_href = href[2:]  # Remove ./ prefix
                    
                    # If in modules directory, ensure links remain in modules directory
                    if 'modules/' in file_path and not href.startswith('../'):
                        # For links like "document_management.md" or "./auth.md" in modules directory
                        # Make sure they stay in the modules directory
                        if not clean_href.startswith('modules/'):
                            # Handle links within the same directory
                            link_path = os.path.normpath(os.path.join(file_dir, clean_href))
                            print(f"Processing modules relative link: {href} -> {link_path}")
                        else:
                            # This shouldn't happen often, but handle it just in case
                            link_path = os.path.normpath(os.path.join(DOCS_DIR, clean_href))
                            print(f"Processing absolute modules link: {href} -> {link_path}")
                    else:
                        # For any other path, process normally
                        link_path = os.path.normpath(os.path.join(file_dir, clean_href))
                        print(f"Processing relative link: {href} -> {link_path}")
                    
                    # Verify the target file exists (for debugging)
                    if os.path.exists(link_path):
                        print(f"Target file exists: {link_path}")
                        link_rel_path = os.path.relpath(link_path, DOCS_DIR)
                        a['href'] = f'/view/{link_rel_path}'
                    else:
                        print(f"WARNING: Target file does not exist: {link_path}")
                        # Add a class to mark broken links and preserve the original href for debugging
                        a['class'] = a.get('class', '') + ' broken-link'
                        a['data-original-href'] = href
                        a['title'] = f"Broken link: {href}"
                        # Try to provide a best-effort link in case the file might exist in a different location
                        filename = os.path.basename(clean_href)
                        a['href'] = f'/search?q={filename}'
                else:
                    # Just append /view to absolute paths
                    a['href'] = f'/view{href}'
            elif not href.startswith(('#', '/')):
                # For other file types, make absolute
                file_dir = os.path.dirname(file_path)
                
                # Handle ./ prefix for other file types as well
                clean_href = href
                if href.startswith('./'):
                    clean_href = href[2:]  # Remove ./ prefix
                
                link_path = os.path.normpath(os.path.join(file_dir, clean_href))
                print(f"Processing relative link (non-MD): {href} -> {link_path}")
                
                if os.path.exists(link_path):
                    print(f"Target file exists: {link_path}")
                else:
                    print(f"WARNING: Target file does not exist: {link_path}")
                
                link_rel_path = os.path.relpath(link_path, DOCS_DIR)
                a['href'] = f'/{link_rel_path}'
    
    return str(soup)

def get_breadcrumbs(file_path):
    """Generate breadcrumb navigation."""
    breadcrumbs = [{'title': 'Home', 'path': '/'}]
    
    parts = os.path.normpath(file_path).split(os.sep)
    current_path = ''
    
    for i, part in enumerate(parts[:-1]):  # Exclude filename
        if part:  # Skip empty parts
            current_path = os.path.join(current_path, part)
            breadcrumbs.append({
                'title': part.replace('_', ' ').title(),
                'path': f'/browse/{current_path}'
            })
    
    # Add current file as last breadcrumb (not a link)
    file_name = parts[-1]
    breadcrumbs.append({
        'title': get_title_from_file(DOCS_DIR / file_path),
        'path': None
    })
    
    return breadcrumbs

@app.route('/')
def index():
    """Home page - show README."""
    return view_markdown('README.md')

@app.route('/view/<path:file_path>')
def view_markdown(file_path):
    """View a markdown file."""
    full_path = DOCS_DIR / file_path
    
    if not full_path.exists() or not full_path.is_file():
        abort(404)
    
    with open(full_path, 'r', encoding='utf-8') as f:
        content = f.read()
    
    processed_html = process_markdown(content, file_path)
    navigation = build_navigation()
    breadcrumbs = get_breadcrumbs(file_path)
    
    return render_template('document.html', 
                          content=processed_html,
                          navigation=navigation,
                          breadcrumbs=breadcrumbs,
                          title=get_title_from_file(full_path),
                          current_path=file_path,
                          dark_mode=request.cookies.get('dark_mode', 'false'))

@app.route('/images/<path:image_path>')
def serve_image(image_path):
    """Serve images from docs directory."""
    return send_from_directory(DOCS_DIR, image_path)

@app.route('/browse/<path:directory>')
def browse_directory(directory):
    """Browse a directory of markdown files."""
    dir_path = DOCS_DIR / directory
    
    if not dir_path.exists() or not dir_path.is_dir():
        abort(404)
    
    files = []
    for file in dir_path.glob('*.md'):
        files.append({
            'title': get_title_from_file(file),
            'path': f'/view/{os.path.relpath(file, DOCS_DIR)}'
        })
    
    subdirs = []
    for subdir in dir_path.glob('*/'):
        if subdir.is_dir() and not subdir.name.startswith('.'):
            subdirs.append({
                'title': subdir.name.replace('_', ' ').title(),
                'path': f'/browse/{os.path.relpath(subdir, DOCS_DIR)}'
            })
    
    breadcrumbs = [{'title': 'Home', 'path': '/'}]
    parts = os.path.normpath(directory).split(os.sep)
    current_path = ''
    
    for part in parts:
        if part:  # Skip empty parts
            current_path = os.path.join(current_path, part)
            breadcrumbs.append({
                'title': part.replace('_', ' ').title(),
                'path': None if current_path == directory else f'/browse/{current_path}'
            })
    
    return render_template('directory.html',
                          files=sorted(files, key=lambda x: x['title']),
                          subdirs=sorted(subdirs, key=lambda x: x['title']),
                          breadcrumbs=breadcrumbs,
                          title=f"Browse: {parts[-1].replace('_', ' ').title()}" if parts else "Browse",
                          dark_mode=request.cookies.get('dark_mode', 'false'))

@app.route('/toggle-theme', methods=['POST'])
def toggle_theme():
    """Toggle between light and dark mode."""
    response = app.make_response('OK')
    dark_mode = request.cookies.get('dark_mode', 'false')
    if dark_mode == 'true':
        response.set_cookie('dark_mode', 'false')
    else:
        response.set_cookie('dark_mode', 'true')
    return response

@app.route('/search')
def search():
    """Simple search functionality."""
    query = request.args.get('q', '').lower()
    if not query or len(query) < 3:
        return render_template('search.html', 
                              results=[],
                              query=query,
                              dark_mode=request.cookies.get('dark_mode', 'false'))
    
    results = []
    for file in DOCS_DIR.glob('**/*.md'):
        if file.is_file():
            try:
                with open(file, 'r', encoding='utf-8') as f:
                    content = f.read()
                
                if query in content.lower() or query in file.name.lower():
                    title = get_title_from_file(file)
                    snippet = get_search_snippet(content, query)
                    results.append({
                        'title': title,
                        'path': f'/view/{os.path.relpath(file, DOCS_DIR)}',
                        'snippet': snippet
                    })
            except Exception:
                continue
    
    return render_template('search.html',
                          results=results,
                          query=query,
                          dark_mode=request.cookies.get('dark_mode', 'false'))

def get_search_snippet(content, query, context_chars=100):
    """Extract a snippet of text around the search query."""
    content_lower = content.lower()
    pos = content_lower.find(query)
    
    if pos == -1:
        # Return beginning of document if query not found in text
        return content[:context_chars] + '...'
    
    start = max(0, pos - context_chars // 2)
    end = min(len(content), pos + len(query) + context_chars // 2)
    
    # Adjust to avoid cutting words
    if start > 0:
        while start > 0 and content[start] != ' ':
            start -= 1
    
    if end < len(content):
        while end < len(content) and content[end] != ' ':
            end += 1
    
    snippet = content[start:end]
    if start > 0:
        snippet = '...' + snippet
    if end < len(content):
        snippet = snippet + '...'
    
    # Highlight the search term
    highlight_pattern = re.compile(re.escape(query), re.IGNORECASE)
    snippet = highlight_pattern.sub(f'<mark>{query}</mark>', snippet)
    
    return snippet

@app.errorhandler(404)
def page_not_found(e):
    return render_template('404.html', dark_mode=request.cookies.get('dark_mode', 'false')), 404

@app.context_processor
def utility_processor():
    """Add utility functions to template context."""
    def active_class(path, current_path):
        return 'active' if path == current_path else ''
    
    return {'active_class': active_class}

# Routes
@app.get("/", response_class=HTMLResponse)
async def index(request: Request):
    """Home page - show README."""
    print(f"Root directory accessed, redirecting to README.md")
    
    # Force navigation build by invalidating cache
    global navigation_cache
    navigation_cache = None
    
    return await view_markdown(request, "README.md")

@app.get("/view/{file_path:path}", response_class=HTMLResponse)
async def view_markdown(request: Request, file_path: str):
    """View a markdown file."""
    print(f"Viewing markdown file: {file_path}")
    full_path = DOCS_DIR / file_path
    
    if not full_path.exists() or not full_path.is_file():
        print(f"File not found: {full_path}")
        # Check if file exists in root directory without 'markdown/'
        alt_path = Path("/Volumes/work/projects/teammateai/q-and-c/repos/tai-quality-and-compliance/docs") / file_path
        if alt_path.exists() and alt_path.is_file():
            print(f"Found file in alternative location: {alt_path}")
            full_path = alt_path
        else:
            print(f"File not found in alternative location either: {alt_path}")
            return templates.TemplateResponse(
                "404.html",
                {"request": request, "dark_mode": request.cookies.get("dark_mode", "false"), "navigation": build_navigation(), "title": "Page Not Found"},
                status_code=404
            )
    
    try:
        with open(full_path, 'r', encoding='utf-8') as f:
            content = f.read()
    except Exception as e:
        print(f"Error reading file {full_path}: {e}")
        raise HTTPException(status_code=500, detail=f"Error reading file: {str(e)}")
    
    processed_html = process_markdown(content, file_path)
    
    # Force rebuild navigation to ensure it's always current
    global navigation_cache
    navigation_cache = None
    navigation = build_navigation()
    
    breadcrumbs = get_breadcrumbs(file_path)
    
    return templates.TemplateResponse(
        "document.html", 
        {
            "request": request,
            "content": processed_html,
            "navigation": navigation,
            "breadcrumbs": breadcrumbs,
            "title": get_title_from_file(full_path),
            "current_path": file_path,
            "dark_mode": request.cookies.get("dark_mode", "false"),
            "username": "admin"  # Add username for display
        }
    )

@app.get("/{file_path:path}")
async def serve_static_files(file_path: str):
    """Serve any file from the docs directory."""
    # First try in markdown directory
    full_path = DOCS_DIR / file_path
    
    if full_path.exists() and full_path.is_file():
        return FileResponse(full_path)
    
    # Then try in base directory
    base_path = BASE_DIR / file_path
    if base_path.exists() and base_path.is_file():
        return FileResponse(base_path)
    
    raise HTTPException(status_code=404, detail="File not found")

@app.get("/browse/{directory:path}", response_class=HTMLResponse)
async def browse_directory(request: Request, directory: str):
    """Browse a directory of markdown files."""
    print(f"Browsing directory: {directory}")
    dir_path = DOCS_DIR / directory
    
    if not dir_path.exists() or not dir_path.is_dir():
        print(f"Directory not found: {dir_path}")
        return templates.TemplateResponse(
            "404.html",
            {"request": request, "dark_mode": request.cookies.get("dark_mode", "false"), "navigation": build_navigation(), "title": "Page Not Found"},
            status_code=404
        )
    
    files = []
    print(f"Looking for MD files in: {dir_path}")
    for file in dir_path.glob('*.md'):
        print(f"Found file: {file}")
        files.append({
            'title': get_title_from_file(file),
            'path': f'/view/{os.path.relpath(file, DOCS_DIR)}'
        })
    
    # Also look for PDFs
    for file in dir_path.glob('*.pdf'):
        print(f"Found PDF: {file}")
        files.append({
            'title': f"{file.stem.replace('_', ' ').title()} (PDF)",
            'path': f'/{os.path.relpath(file, DOCS_DIR)}'
        })
    
    subdirs = []
    for subdir in dir_path.glob('*/'):
        if subdir.is_dir() and not subdir.name.startswith('.'):
            print(f"Found subdirectory: {subdir}")
            subdirs.append({
                'title': subdir.name.replace('_', ' ').title(),
                'path': f'/browse/{os.path.relpath(subdir, DOCS_DIR)}'
            })
    
    breadcrumbs = [{'title': 'Home', 'path': '/'}]
    parts = os.path.normpath(directory).split(os.sep)
    current_path = ''
    
    for part in parts:
        if part:  # Skip empty parts
            current_path = os.path.join(current_path, part)
            breadcrumbs.append({
                'title': part.replace('_', ' ').title(),
                'path': None if current_path == directory else f'/browse/{current_path}'
            })
    
    # Force rebuild navigation
    global navigation_cache
    navigation_cache = None
    
    return templates.TemplateResponse(
        "directory.html",
        {
            "request": request,
            "files": sorted(files, key=lambda x: x['title']),
            "subdirs": sorted(subdirs, key=lambda x: x['title']),
            "breadcrumbs": breadcrumbs,
            "title": f"Browse: {parts[-1].replace('_', ' ').title()}" if parts else "Browse",
            "dark_mode": request.cookies.get("dark_mode", "false"),
            "navigation": build_navigation(),
            "username": "admin"
        }
    )

# Theme is now handled client-side with localStorage

# Search is now handled by main.py

@app.exception_handler(404)
async def not_found_exception_handler(request: Request, exc):
    # Force rebuild navigation
    global navigation_cache
    navigation_cache = None
    
    return templates.TemplateResponse(
        "404.html", 
        {
            "request": request,
            "dark_mode": request.cookies.get("dark_mode", "false"),
            "navigation": build_navigation(),
            "title": "Page Not Found",
            "username": "admin"
        },
        status_code=404
    )

if __name__ == '__main__':
    import uvicorn
    uvicorn.run("app:app", host="0.0.0.0", port=5000, reload=True)