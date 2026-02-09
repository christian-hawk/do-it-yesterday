import os
import markdown
from fastapi import FastAPI, HTTPException, Depends, Request, Response, Query
from fastapi.responses import HTMLResponse, FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from starlette.status import HTTP_401_UNAUTHORIZED, HTTP_404_NOT_FOUND
from pathlib import Path
import re
from bs4 import BeautifulSoup
import secrets
import logging
from typing import List, Dict, Optional, Any
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize FastAPI
app = FastAPI(title="Markdown Docs Viewer")
security = HTTPBasic()

# Configure base dirs
BASE_DIR = Path(__file__).resolve().parent
DOCS_DIR = Path(os.path.join(BASE_DIR, 'markdown'))
TEMPLATES_DIR = Path(os.path.join(BASE_DIR, "templates"))
STATIC_DIR = Path(os.path.join(BASE_DIR, "static"))

# Create directories if they don't exist
os.makedirs(TEMPLATES_DIR, exist_ok=True)
os.makedirs(STATIC_DIR, exist_ok=True)

# Configure templates
templates = Jinja2Templates(directory=str(TEMPLATES_DIR))

# Markdown extensions
MARKDOWN_EXTENSIONS = [
    'tables', 'fenced_code', 'codehilite', 'toc', 'attr_list',
    'md_in_html', 'nl2br', 'sane_lists'
]

# Navigation cache
navigation_cache = None

def get_auth_credentials(credentials: HTTPBasicCredentials = Depends(security)):
    """Verify authentication credentials."""
    correct_username = os.getenv("DOCS_LOGIN", "admin")
    correct_password = os.getenv("DOCS_PASSWORD", "password")
    
    is_username_correct = secrets.compare_digest(credentials.username, correct_username)
    is_password_correct = secrets.compare_digest(credentials.password, correct_password)
    
    if not (is_username_correct and is_password_correct):
        raise HTTPException(
            status_code=HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
            headers={"WWW-Authenticate": "Basic"},
        )
    return credentials.username

def build_navigation() -> Dict[str, List[Dict[str, str]]]:
    """Build navigation structure from docs directory."""
    global navigation_cache
    
    if navigation_cache:
        return navigation_cache
    
    nav = {"core": [], "modules": [], "data_models": []}
    
    # Process main docs from markdown directory
    for file in DOCS_DIR.glob('*.md'):
        if file.name not in ['README.md', 'NAVIGATION.md', 'md_viewer_architecture.md']:
            title = get_title_from_file(file)
            nav["core"].append({
                "title": title,
                "path": str(file.relative_to(DOCS_DIR))
            })
    
    # Also check for markdown files in the root directory
    for file in BASE_DIR.glob('*.md'):
        if file.name not in ['README.md', 'NAVIGATION.md', 'md_viewer_architecture.md']:
            title = get_title_from_file(file)
            
            # Avoid duplicating items
            path = file.name
            if not any(item['path'] == path for item in nav["core"]):
                nav["core"].append({
                    "title": title,
                    "path": path
                })
    
    # Process modules
    modules_dir = DOCS_DIR / 'modules'
    if modules_dir.exists():
        for file in modules_dir.glob('*.md'):
            if file.name != 'NAVIGATION.md':
                title = get_title_from_file(file)
                nav["modules"].append({
                    "title": title,
                    "path": str(file.relative_to(DOCS_DIR))
                })
    
    # Process data models
    data_models_dir = DOCS_DIR / 'data_models'
    if data_models_dir.exists():
        for file in data_models_dir.glob('*.md'):
            title = get_title_from_file(file)
            nav["data_models"].append({
                "title": title,
                "path": str(file.relative_to(DOCS_DIR))
            })
    
    # Sort alphabetically by title
    for section in nav:
        nav[section] = sorted(nav[section], key=lambda x: x["title"])
    
    navigation_cache = nav
    return nav

def get_title_from_file(file_path: Path) -> str:
    """Extract title from markdown file."""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            first_line = f.readline().strip()
            if first_line.startswith('# '):
                return first_line[2:]
            else:
                # Use filename as fallback
                return file_path.stem.replace('_', ' ').title()
    except Exception as e:
        logger.error(f"Error reading title from {file_path}: {e}")
        # Use filename as fallback
        return file_path.stem.replace('_', ' ').title()

def process_markdown(content: str, file_path: str) -> str:
    """Process markdown content to HTML with necessary transformations."""
    # Convert markdown to HTML
    html = markdown.markdown(content, extensions=MARKDOWN_EXTENSIONS)
    
    # Process with BeautifulSoup for additional transformations
    soup = BeautifulSoup(html, 'html.parser')
    
    # Update relative image URLs
    for img in soup.find_all('img'):
        src = img.get('src')
        if src and not src.startswith(('http://', 'https://')):
            if src.startswith('/'):
                # Absolute path from docs root
                img['src'] = src
            else:
                # Relative path from current file
                file_dir = os.path.dirname(file_path)
                img_path = os.path.normpath(os.path.join(file_dir, src))
                img_rel_path = os.path.relpath(img_path, DOCS_DIR)
                img['src'] = f'/files/{img_rel_path}'
    
    # Update relative links
    for a in soup.find_all('a'):
        href = a.get('href')
        if href and not href.startswith(('http://', 'https://', '#')):
            if href.startswith('./'):
                href = href[2:]  # Remove ./ prefix
            
            # If link ends with .md, route to our viewer
            if href.endswith('.md'):
                # Try to handle different types of paths
                if href.startswith('/'):
                    # Absolute path
                    a['href'] = f'/view{href}'
                else:
                    # Handle simple filename (like "security.md")
                    if '/' not in href:
                        a['href'] = f'/view/{href}'
                    else:
                        # Relative path from current file
                        file_dir = os.path.dirname(file_path)
                        link_path = os.path.normpath(os.path.join(file_dir, href))
                        
                        # Check if path is within markdown directory
                        try:
                            link_rel_path = os.path.relpath(link_path, DOCS_DIR)
                            a['href'] = f'/view/{link_rel_path}'
                        except ValueError:
                            # Handle paths outside of markdown directory
                            a['href'] = f'/view/{os.path.basename(href)}'
            else:
                # For other file types, keep as is but make absolute
                if not href.startswith('/'):
                    file_dir = os.path.dirname(file_path)
                    link_path = os.path.normpath(os.path.join(file_dir, href))
                    
                    # Check if path is within markdown directory
                    try:
                        link_rel_path = os.path.relpath(link_path, DOCS_DIR)
                        a['href'] = f'/files/{link_rel_path}'
                    except ValueError:
                        # Handle paths outside of markdown directory
                        a['href'] = f'/files/{os.path.basename(href)}'
    
    return str(soup)

def get_breadcrumbs(file_path: str) -> List[Dict[str, Optional[str]]]:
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

def get_search_snippet(content: str, query: str, context_chars: int = 100) -> str:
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

# Mount static files directory
try:
    os.makedirs(STATIC_DIR, exist_ok=True)
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
except Exception as e:
    logger.error(f"Error mounting static directory: {e}")

# Routes
@app.get("/search", response_class=HTMLResponse)
async def search(
    request: Request, 
    q: Optional[str] = Query(None, description="Search query"),
    username: str = Depends(get_auth_credentials)
):
    """Enhanced search functionality across all markdown files."""
    query = q.lower() if q else ""
    results = []
    
    if query and len(query) >= 2:  # Reduced minimum length to 2 characters
        # First try DOCS_DIR
        file_paths = list(DOCS_DIR.glob('**/*.md'))
        
        # Also check the root directory
        root_md_files = list(BASE_DIR.glob('*.md'))
        
        # Combine both file lists
        all_files = file_paths + root_md_files
        
        for file in all_files:
            if file.is_file():
                try:
                    with open(file, 'r', encoding='utf-8') as f:
                        content = f.read()
                    
                    if query in content.lower() or query in file.name.lower():
                        title = get_title_from_file(file)
                        snippet = get_search_snippet(content, query)
                        
                        # Handle paths differently based on their location
                        if DOCS_DIR in file.parents:
                            path = f'/view/{os.path.relpath(file, DOCS_DIR)}'
                        else:
                            path = f'/view/{file.name}'
                            
                        results.append({
                            'title': title,
                            'path': path,
                            'snippet': snippet
                        })
                except Exception as e:
                    logger.error(f"Error searching in file {file}: {e}")
                    continue
    
    return templates.TemplateResponse(
        "search.html",
        {
            "request": request,
            "results": results,
            "query": query,
            "dark_mode": request.cookies.get("dark_mode", "false"),
            "username": username,
            "navigation": build_navigation(),
            "title": "Search Results"
        }
    )

@app.get("/", response_class=HTMLResponse)
async def index(request: Request, username: str = Depends(get_auth_credentials)):
    """Home page - show README."""
    # Try first in the root directory
    root_readme = BASE_DIR / "README.md"
    if root_readme.exists():
        return await view_markdown(request, "README.md", username)
    
    # Fallback to markdown directory README
    markdown_readme = DOCS_DIR / "README.md"
    if markdown_readme.exists():
        return await view_markdown(request, "README.md", username)
    
    # If no README found, show a welcome page
    return templates.TemplateResponse(
        "document.html", 
        {
            "request": request,
            "content": "<h1>Welcome to Quality & Compliance Documentation</h1><p>Please select a document from the navigation menu.</p>",
            "navigation": build_navigation(),
            "breadcrumbs": [{'title': 'Home', 'path': None}],
            "title": "Welcome", 
            "current_path": "",
            "dark_mode": request.cookies.get("dark_mode", "false"),
            "username": username
        }
    )

@app.get("/view/{file_path:path}", response_class=HTMLResponse)
async def view_markdown(request: Request, file_path: str, username: str = Depends(get_auth_credentials)):
    """View a markdown file."""
    # First try in the markdown directory
    full_path = DOCS_DIR / file_path
    
    # If not found in markdown dir, try the root directory
    if not full_path.exists() or not full_path.is_file():
        # Check if it's a file in the root directory (like README.md)
        root_file = BASE_DIR / file_path.split('/')[-1]  # Get just the filename 
        if root_file.exists() and root_file.is_file():
            full_path = root_file
        else:
            return templates.TemplateResponse(
                "404.html",
                {
                    "request": request, 
                    "dark_mode": request.cookies.get("dark_mode", "false"), 
                    "navigation": build_navigation(), 
                    "title": "Page Not Found",
                    "username": username
                },
                status_code=HTTP_404_NOT_FOUND
            )
    
    try:
        with open(full_path, 'r', encoding='utf-8') as f:
            content = f.read()
    except Exception as e:
        logger.error(f"Error reading file {full_path}: {e}")
        raise HTTPException(status_code=500, detail=f"Error reading file: {str(e)}")
    
    processed_html = process_markdown(content, file_path)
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
            "username": username
        }
    )

@app.get("/files/{file_path:path}")
async def serve_static_files(file_path: str, username: str = Depends(get_auth_credentials)):
    """Serve any file from the docs directory."""
    # First try in the markdown directory
    full_path = DOCS_DIR / file_path
    
    if not full_path.exists() or not full_path.is_file():
        # Try base directory
        base_path = BASE_DIR / file_path
        if base_path.exists() and base_path.is_file():
            return FileResponse(base_path)
        
        # Try just the filename
        filename = os.path.basename(file_path)
        base_filename = BASE_DIR / filename
        if base_filename.exists() and base_filename.is_file():
            return FileResponse(base_filename)
            
        # If still not found, check if any path contains the filename
        for root, dirs, files in os.walk(BASE_DIR):
            if filename in files:
                file_full_path = os.path.join(root, filename)
                return FileResponse(file_full_path)
                
        raise HTTPException(status_code=404, detail="File not found")
    
    return FileResponse(full_path)

@app.get("/browse/{directory:path}", response_class=HTMLResponse)
async def browse_directory(request: Request, directory: str, username: str = Depends(get_auth_credentials)):
    """Browse a directory of markdown files."""
    dir_path = DOCS_DIR / directory
    
    if not dir_path.exists() or not dir_path.is_dir():
        return templates.TemplateResponse(
            "404.html",
            {"request": request, "dark_mode": request.cookies.get("dark_mode", "false"), "navigation": build_navigation(), "title": "Page Not Found"},
            status_code=HTTP_404_NOT_FOUND
        )
    
    files = []
    # Get all markdown files
    for file in dir_path.glob('*.md'):
        files.append({
            'title': get_title_from_file(file),
            'path': f'/view/{os.path.relpath(file, DOCS_DIR)}'
        })
        
    # Also check for PDF and other file types
    for file in dir_path.glob('*.*'):
        if file.suffix.lower() not in ['.md']:  # Skip markdown files as they're already added
            files.append({
                'title': file.stem.replace('_', ' ').title(),
                'path': f'/files/{os.path.relpath(file, DOCS_DIR)}'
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
    
    return templates.TemplateResponse(
        "directory.html",
        {
            "request": request,
            "files": sorted(files, key=lambda x: x['title']),
            "subdirs": sorted(subdirs, key=lambda x: x['title']),
            "breadcrumbs": breadcrumbs,
            "title": f"Browse: {parts[-1].replace('_', ' ').title()}" if parts else "Browse",
            "dark_mode": request.cookies.get("dark_mode", "false"),
            "username": username,
            "navigation": build_navigation()
        }
    )

@app.post("/toggle-theme")
async def toggle_theme(request: Request, username: str = Depends(get_auth_credentials)):
    """Toggle between light and dark mode."""
    dark_mode = request.cookies.get("dark_mode", "false")
    response = Response("Theme toggled")
    if dark_mode == "true":
        response.set_cookie(key="dark_mode", value="false")
    else:
        response.set_cookie(key="dark_mode", value="true")
    return response

    
    return templates.TemplateResponse(
        "search.html",
        {
            "request": request,
            "results": results,
            "query": query,
            "dark_mode": request.cookies.get("dark_mode", "false"),
            "username": username,
            "navigation": build_navigation(),
            "title": "Search Results"
        }
    )

@app.exception_handler(404)
async def not_found_exception_handler(request: Request, exc):
    return templates.TemplateResponse(
        "404.html", 
        {
            "request": request,
            "dark_mode": request.cookies.get("dark_mode", "false"),
            "navigation": build_navigation(),
            "title": "Page Not Found",
            "username": request.cookies.get("username", "admin")  # Add username for UI consistency
        },
        status_code=404
    )

# Middleware for handling direct .md file requests
@app.middleware("http")
async def redirect_md_files(request: Request, call_next):
    # Check if this is a direct request for a markdown file
    path = request.url.path
    if path.endswith('.md') and not path.startswith('/view/'):
        # Redirect to the view endpoint
        return RedirectResponse(url=f"/view{path}", status_code=302)
    
    response = await call_next(request)
    return response

@app.get("/{file_path:path}")
async def catch_all(request: Request, file_path: str, username: str = Depends(get_auth_credentials)):
    """Catch-all route for handling various file types."""
    # Special handling for .md files - redirect to /view/ endpoint
    if file_path.endswith('.md'):
        logger.info(f"Redirecting markdown file to view endpoint: {file_path}")
        return RedirectResponse(url=f"/view/{file_path}", status_code=302)
    
    # Handle all other files
    full_path = DOCS_DIR / file_path
    if full_path.exists() and full_path.is_file():
        if full_path.suffix.lower() == '.md':
            return RedirectResponse(url=f"/view/{file_path}", status_code=302)
        return FileResponse(full_path)
    
    # If still not found, try base directory
    base_path = BASE_DIR / file_path
    if base_path.exists() and base_path.is_file():
        if base_path.suffix.lower() == '.md':
            return RedirectResponse(url=f"/view/{file_path}", status_code=302)
        return FileResponse(base_path)
        
    # Check for just the filename - useful for root directory links
    filename = os.path.basename(file_path)
    base_filename = BASE_DIR / filename
    markdown_filename = DOCS_DIR / filename
    
    if base_filename.exists() and base_filename.is_file():
        if base_filename.suffix.lower() == '.md':
            return RedirectResponse(url=f"/view/{filename}", status_code=302)
        return FileResponse(base_filename)
    
    if markdown_filename.exists() and markdown_filename.is_file():
        if markdown_filename.suffix.lower() == '.md':
            return RedirectResponse(url=f"/view/{filename}", status_code=302)
        return FileResponse(markdown_filename)
    
    # Final fallback - show 404 page
    return templates.TemplateResponse(
        "404.html",
        {
            "request": request, 
            "dark_mode": request.cookies.get("dark_mode", "false"), 
            "navigation": build_navigation(), 
            "title": "Page Not Found",
            "username": username
        },
        status_code=404
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
