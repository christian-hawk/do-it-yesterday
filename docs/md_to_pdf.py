#!/usr/bin/env python3
"""
Markdown to PDF Converter for Q&C Documentation

This script creates a PDF document from Markdown files based on the navigation structure.
It preserves the natural order defined in NAVIGATION.md files and includes images.
"""

import os
import re
import markdown
from weasyprint import HTML, CSS
from bs4 import BeautifulSoup
import base64
from urllib.parse import urlparse, unquote
import argparse
import datetime

class DocConverter:
    def __init__(self, base_dir, output_file='documentation.pdf', landscape=False, author_info=None):
        self.base_dir = os.path.abspath(base_dir)
        self.output_file = output_file
        self.processed_files = set()
        self.html_content = []
        self.toc = []
        self.landscape = landscape
        
        # Default author info
        if author_info is None:
            self.author_info = {
                'name': 'Maciej Krupowies',
                'email': 'maciej.krupowies@teammateai.com',
                'title': 'Solutions Architect',
                'date': datetime.datetime.now().strftime('%B %d, %Y'),
                'revision': '1.0',
            }
        else:
            self.author_info = author_info
            
    def extract_navigation_order(self, navigation_file):
        """Extract file paths from navigation markdown in order they appear"""
        with open(navigation_file, 'r') as f:
            content = f.read()
            
        # Find all markdown links
        links = re.findall(r'\[.*?\]\((.*?\.md)\)', content)
        
        # Filter duplicate links while preserving order
        unique_links = []
        seen = set()
        missing_files = []
        
        for link in links:
            # Normalize the path
            norm_path = os.path.normpath(link)
            if norm_path not in seen and not norm_path.endswith('NAVIGATION.md'):
                seen.add(norm_path)
                # Convert to absolute path
                if not os.path.isabs(norm_path):
                    norm_path = os.path.join(os.path.dirname(navigation_file), norm_path)
                
                # Only add files that exist
                if os.path.exists(norm_path):
                    unique_links.append(os.path.abspath(norm_path))
                else:
                    missing_files.append(norm_path)
        
        # Report skipped files in a cleaner way
        if missing_files:
            print(f"Skipping non-existent files referenced in {os.path.basename(navigation_file)}:")
            for f in missing_files:
                print(f"  - {os.path.basename(f)}")
            print("")
                
        return unique_links
    
    def process_markdown_file(self, file_path):
        """Convert a markdown file to HTML"""
        if file_path in self.processed_files:
            return None
        
        self.processed_files.add(file_path)
        
        if not os.path.exists(file_path):
            print(f"Warning: File {file_path} not found")
            return None
            
        with open(file_path, 'r') as f:
            md_content = f.read()
        
        # Remove Markdown highlights that show up as yellow in the PDF
        md_content = re.sub(r'==([^=]+)==', r'\1', md_content)  # ==highlighted== format
        md_content = re.sub(r'<mark>([^<]+)</mark>', r'\1', md_content)  # <mark>highlighted</mark> format
        
        # Pre-process ASCII art tables and code blocks
        md_content = self._preprocess_ascii_art(md_content)
        
        # Convert markdown to HTML
        html = markdown.markdown(
            md_content,
            extensions=['tables', 'fenced_code', 'codehilite', 'toc']
        )
        
        # Clean up any HTML tags that were rendered as text
        html = re.sub(r'&lt;div\s+class=[\'"]ascii-art[\'"].*?&gt;', '', html)
        html = re.sub(r'&lt;/div&gt;', '', html)
        
        # Process the HTML with BeautifulSoup
        soup = BeautifulSoup(html, 'html.parser')
        
        # Extract title for TOC
        title = None
        h1 = soup.find('h1')
        if h1:
            title = h1.text
        else:
            # Use filename if no H1
            title = os.path.basename(file_path).replace('.md', '')
        
        # Add to table of contents
        self.toc.append((title, len(self.toc) + 1))
        
        # Process images
        self._process_images(soup, file_path)
        
        # Process internal links
        self._process_links(soup, file_path)
        
        # Process code and pre blocks for better display
        self._process_code_blocks(soup)
        
        # Add page break div
        page_break = soup.new_tag('div')
        page_break['class'] = 'page-break'
        soup.append(page_break)
        
        return str(soup)
        
    def _preprocess_ascii_art(self, content):
        """Preprocess ASCII art tables to ensure they render properly"""
        # First, remove any literal <div class='ascii-art'> tags that might appear in the text
        content = re.sub(r'<div\s+class=[\'"]ascii-art[\'"].*?>', '', content)
        content = re.sub(r'</div>', '', content)

        # Find code blocks that might contain ASCII art
        code_blocks = re.findall(r'```(?:\w+)?\n(.*?)\n```', content, re.DOTALL)

        for block in code_blocks:
            # Check if the block might be ASCII art or a diagram
            is_ascii_art = False
            
            # Check for timeline graphs (blocks with █ character)
            if '█' in block:
                is_ascii_art = True
                
            # Check for table-like structures with pipe characters
            if any(line.count('|') > 1 for line in block.split('\n')):
                is_ascii_art = True
            
            # Check for box-drawing characters
            if re.search(r'[\+\-\|\*]{10,}', block):
                is_ascii_art = True
                
            # Check for very wide lines
            max_line_length = max((len(line) for line in block.split('\n')), default=0)
            if max_line_length > 80:
                is_ascii_art = True
                
            # Check for flow charts and diagrams (blocks with arrows or connections)
            if '→' in block or '←' in block or '↑' in block or '↓' in block or '-->' in block or '<--' in block or '=>' in block:
                is_ascii_art = True
                
            # Check for blocks with multiple lines containing equal signs or dashes (typical for headers/footers in ASCII art)
            if sum(1 for line in block.split('\n') if '---' in line or '===' in line) > 1:
                is_ascii_art = True

            if is_ascii_art:
                # Use a marker that won't be confused with actual content
                marker = f"__ASCII_ART_BLOCK_{id(block)}__"
                # Replace the block temporarily
                content = content.replace("```\n" + block + "\n```", marker)
                # Add the HTML wrapper but in a way that won't be interpreted as Markdown
                styled_block = f"```\n{block}\n```"
                # Replace the marker
                content = content.replace(marker, styled_block)

        return content
    
    def _process_images(self, soup, current_file):
        """Handle image paths and embed them"""
        for img in soup.find_all('img'):
            src = img.get('src', '')
            if not src:
                continue
                
            # Handle relative paths
            if not os.path.isabs(src) and not src.startswith(('http://', 'https://')):
                img_path = os.path.join(os.path.dirname(current_file), src)
                img_path = os.path.abspath(img_path)
                
                if os.path.exists(img_path):
                    # Determine image type
                    img_type = os.path.splitext(img_path)[1][1:].lower()
                    if img_type == 'jpg':
                        img_type = 'jpeg'
                        
                    # Read and encode image
                    with open(img_path, 'rb') as f:
                        img_data = base64.b64encode(f.read()).decode('utf-8')
                        
                    # Update src with data URI
                    img['src'] = f"data:image/{img_type};base64,{img_data}"
                else:
                    print(f"Warning: Image {img_path} not found")
    
    def _process_links(self, soup, current_file):
        """Process internal links"""
        for a in soup.find_all('a'):
            href = a.get('href', '')
            if not href:
                continue
                
            # Only process markdown file links
            if href.endswith('.md'):
                # Handle relative paths
                if not os.path.isabs(href):
                    link_path = os.path.join(os.path.dirname(current_file), href)
                    link_path = os.path.abspath(link_path)
                else:
                    link_path = href
                    
                # Replace with anchor links in the final PDF
                a['href'] = f"#{os.path.basename(link_path).replace('.md', '')}"
    
    def _process_code_blocks(self, soup):
        """Enhance code blocks for better display"""
        # Process pre tags that might contain ASCII art
        for pre in soup.find_all('pre'):
            # Look for our special ASCII art marker
            ascii_div = pre.find('div', class_='ascii-art')

            # Sometimes the HTML can be escaped and appear as text content
            html_content = pre.decode_contents()
            contains_ascii_art_tag = 'class="ascii-art"' in html_content or "class='ascii-art'" in html_content
            
            # Also detect ASCII art content by checking for typical patterns
            contains_timeline = '█' in html_content  # Timeline charts use these block characters
            contains_table = html_content.count('|') > 5  # Tables have pipe characters
            contains_diagram = any(c in html_content for c in ['┌', '┐', '┘', '└', '─', '│', '├', '┤', '┬', '┴'])
            
            is_ascii_art = ascii_div or contains_ascii_art_tag or contains_timeline or contains_table or contains_diagram

            if is_ascii_art:
                # If we have literal HTML tags inside the pre, clean them
                if contains_ascii_art_tag and not ascii_div:
                    # Remove the literal HTML tags that were rendered as text
                    html_content = re.sub(r'<div\s+class=[\'"]ascii-art[\'"].*?>', '', html_content)
                    html_content = re.sub(r'</div>', '', html_content)
                    pre.string = html_content
                
                # Add special styling for ASCII art
                pre['class'] = pre.get('class', []) + ['ascii-art-container']
                # Force horizontal scrolling for very wide content and use 8px font
                pre['style'] = 'overflow-x: auto; white-space: pre; font-family: monospace; max-width: 100%; font-size: 8px !important;'
                # Explicitly set width to be as wide as possible within the page
                pre['width'] = '100%'
                
                # Only get custom style if ascii_div exists (not for text cleanup cases)
                custom_style = ''
                if ascii_div:
                    custom_style = ascii_div.get('style', '')
                
                # Add a note for very wide content
                if contains_ascii_art_tag or contains_timeline or contains_table or contains_diagram:
                    note = soup.new_tag('div')
                    note['class'] = 'ascii-art-note'
                    note['style'] = 'color: #666; font-size: 0.8em; font-style: italic; text-align: center;'
                    note.string = "Note: This diagram/table is formatted for optimal display. Use --landscape option for best results."
                    pre.insert_after(note)
            
            # For all code blocks, ensure they have proper styling
            # This ensures code doesn't overflow the page
            code_tag = pre.find('code')
            if code_tag:
                # For regular code (not ASCII art), use word-wrap
                if not is_ascii_art:
                    code_tag['style'] = 'white-space: pre-wrap; word-break: break-word; display: block; font-family: monospace;'
                else:
                    # For ASCII art, preserve spaces and use scrolling, with 8px font size
                    code_tag['style'] = 'white-space: pre; font-family: monospace; overflow-x: auto; font-size: 8px !important;'
    
    def create_cover_page(self):
        """Generate a cover page with logo and author information"""
        # Path to logo file (relative to base_dir)
        logo_path = os.path.join(self.base_dir, 'img', 'teammateai_logo.png')
        logo_html = ""
        
        # Load and encode the logo if it exists
        if os.path.exists(logo_path):
            with open(logo_path, 'rb') as f:
                logo_data = base64.b64encode(f.read()).decode('utf-8')
                logo_html = f"""
                <div class="logo-container">
                    <img src="data:image/png;base64,{logo_data}" alt="TeammateAI Logo" class="logo">
                </div>
                """
        
        # Create cover page
        cover_html = f"""
        <div class="cover-page">
            {logo_html}
            <h1 class="cover-title">Quality & Compliance Documentation</h1>
            <div class="cover-info">
                <p class="author-name">{self.author_info['name']}</p>
                <p class="author-email">{self.author_info['email']}</p>
                <p class="author-title">{self.author_info['title']}</p>
                <p class="doc-date">Date: {self.author_info['date']}</p>
                <p class="doc-version">Revision: {self.author_info['revision']}</p>
            </div>
        </div>
        <div class="page-break"></div>
        """
        
        return cover_html
    
    def generate_pdf(self):
        """Generate the final PDF"""
        # Start with main navigation
        main_nav_path = os.path.join(self.base_dir, 'NAVIGATION.md')
        if not os.path.exists(main_nav_path):
            raise FileNotFoundError(f"Main navigation file not found at {main_nav_path}")
        
        # Get ordered list of files from navigation
        ordered_files = self.extract_navigation_order(main_nav_path)
        
        # Add module navigation if it exists
        module_nav_path = os.path.join(self.base_dir, 'modules', 'NAVIGATION.md')
        if os.path.exists(module_nav_path):
            module_files = self.extract_navigation_order(module_nav_path)
            # Add unique module files that weren't already in the main navigation
            for file_path in module_files:
                if file_path not in ordered_files:
                    ordered_files.append(file_path)
        
        # Process each file in order
        for file_path in ordered_files:
            html = self.process_markdown_file(file_path)
            if html:
                self.html_content.append(html)
        
        # Generate table of contents
        toc_html = "<h1>Table of Contents</h1><ul class='toc'>"
        for title, num in self.toc:
            toc_html += f"<li><a href='#{title.lower().replace(' ', '-')}'>{title}</a></li>"
        toc_html += "</ul><div class='page-break'></div>"
        
        # Create cover page
        cover_html = self.create_cover_page()
        
        # Combine all HTML content
        final_html = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>Q&C Documentation</title>
            <style>
                @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700&display=swap');
                
                body {{ 
                    font-family: 'Roboto', Arial, sans-serif; 
                    line-height: 1.6; 
                    margin: 0; 
                    padding: 0; 
                    color: #333; 
                }}
                
                /* Cover Page Styles */
                .cover-page {{
                    height: 100vh;
                    width: 100%;
                    display: flex;
                    flex-direction: column;
                    justify-content: center;
                    align-items: center;
                    text-align: center;
                    background-color: #0e1b2b;
                    color: #fff;
                    margin: 0;
                    padding: 0;
                    box-sizing: border-box;
                }}
                
                .logo-container {{
                    margin-bottom: 3cm;
                }}
                
                .logo {{
                    max-width: 300px;
                    height: auto;
                }}
                
                .cover-title {{
                    font-size: 32pt;
                    font-weight: 700;
                    margin-bottom: 3cm;
                    text-transform: uppercase;
                    letter-spacing: 1px;
                }}
                
                .cover-info {{
                    font-size: 14pt;
                    line-height: 1.8;
                }}
                
                .author-name {{
                    font-weight: 700;
                    font-size: 18pt;
                    margin-bottom: 5px;
                }}
                
                .author-email,
                .author-title {{
                    margin: 5px 0;
                }}
                
                .doc-date,
                .doc-version {{
                    margin-top: 15px;
                }}
                
                /* Document Content Styles */
                .content-container {{
                    padding: 2cm;
                }}
                
                h1 {{ 
                    page-break-before: always;
                    font-size: 24pt;
                    color: #0056b3;
                    border-bottom: 1px solid #ddd;
                    padding-bottom: 10px;
                    margin-top: 0;
                }}
                
                h1:first-child {{ 
                    page-break-before: avoid; 
                }}
                
                h2 {{
                    font-size: 18pt;
                    color: #00468c;
                    margin-top: 30px;
                }}
                
                h3 {{
                    font-size: 16pt;
                    color: #086db1;
                }}
                
                h4 {{
                    font-size: 14pt;
                    color: #3489cc;
                }}
                
                img {{ 
                    max-width: 100%; 
                    height: auto; 
                }}
                
                code {{ 
                    background-color: #f5f5f5; 
                    padding: 2px 4px; 
                    border-radius: 4px; 
                    font-family: monospace;
                    font-size: 10pt;
                }}
                
                pre {{ 
                    background-color: #f5f5f5; 
                    padding: 15px; 
                    border-radius: 4px; 
                    overflow-x: auto; 
                    page-break-inside: avoid;
                    border: 1px solid #e0e0e0;
                    margin: 20px 0;
                }}
                
                table {{ 
                    border-collapse: collapse; 
                    width: 100%; 
                    margin: 25px 0; 
                    page-break-inside: avoid;
                    border: 1px solid #ddd;
                }}
                
                th, td {{ 
                    border: 1px solid #ddd; 
                    padding: 12px 15px; 
                    text-align: left;
                }}
                
                th {{ 
                    background-color: #f8f8f8; 
                    font-weight: bold;
                }}
                
                tr:nth-child(even) {{
                    background-color: #f9f9f9;
                }}
                
                .page-break {{ 
                    page-break-after: always; 
                }}
                
                .toc {{ 
                    list-style-type: none;
                    padding-left: 0;
                }}
                
                .toc li {{
                    margin-bottom: 8px;
                }}
                
                .toc a {{
                    text-decoration: none;
                    color: #0066cc;
                }}
                
                /* Styles for ASCII art */
                pre.ascii-art-container {{ 
                    overflow-x: auto; 
                    max-width: 100%; 
                    font-family: monospace; 
                    page-break-inside: avoid;
                    background-color: #f8f8f8;
                    font-size: 8px !important;
                }}
                
                pre.ascii-art-container code {{ 
                    white-space: pre; 
                    overflow-x: auto; 
                    display: block;
                    background-color: transparent;
                    font-size: 8px !important;
                }}
                
                .ascii-art {{ 
                    white-space: pre; 
                    font-family: monospace; 
                    display: block; 
                    width: 100%; 
                    overflow-x: auto;
                    font-size: 8px !important;
                }}
                
                .ascii-art-note {{ 
                    margin-top: 5px; 
                    margin-bottom: 15px; 
                    font-style: italic;
                    color: #666;
                    font-size: 9pt;
                    text-align: center;
                }}
                
                /* Print Styles */
                @media print {{
                    pre:not(.ascii-art-container) {{ 
                        white-space: pre-wrap; 
                        word-break: break-word; 
                    }}
                    
                    code:not(.ascii-art-container code) {{ 
                        word-break: break-word; 
                    }}
                    
                    .ascii-art {{ 
                        overflow-x: visible;
                        font-size: 8px !important;
                    }}
                    
                    pre.ascii-art-container {{ 
                        overflow-x: visible;
                        font-size: 8px !important;
                    }}
                    
                    pre.ascii-art-container code {{
                        font-size: 8px !important;
                    }}
                    
                    /* Table of contents formatting */
                    .toc a::after {{
                        content: " (page " target-counter(attr(href), page) ")";
                    }}
                }}
            </style>
        </head>
        <body>
            {cover_html}
            <div class="content-container">
                {toc_html}
                {"".join(self.html_content)}
            </div>
        </body>
        </html>
        """
        
        # Determine page size based on landscape mode
        page_size = 'A4 landscape' if self.landscape else 'A4'
        
        # Create PDF
        HTML(string=final_html).write_pdf(
            self.output_file,
            stylesheets=[
                CSS(string=f'@page {{ size: {page_size}; margin: 0; }}')
            ]
        )
        
        print(f"PDF created successfully: {self.output_file}")
        print(f"Processed {len(self.processed_files)} files")
        print(f"Page orientation: {'Landscape' if self.landscape else 'Portrait'}")


def main():
    parser = argparse.ArgumentParser(description='Convert Markdown documentation to PDF')
    parser.add_argument('--dir', default='.', help='Base directory containing documentation (default: current directory)')
    parser.add_argument('--output', default='documentation.pdf', help='Output PDF filename (default: documentation.pdf)')
    parser.add_argument('--landscape', action='store_true', help='Use landscape orientation (default: portrait)')
    parser.add_argument('--author', default='Maciej Krupowies', help='Author name')
    parser.add_argument('--email', default='maciej.krupowies@teammateai.com', help='Author email')
    parser.add_argument('--title', default='Solutions Architect', help='Author title')
    parser.add_argument('--revision', default='1.0', help='Document revision number')
    
    args = parser.parse_args()
    
    # Prepare author info
    author_info = {
        'name': args.author,
        'email': args.email,
        'title': args.title,
        'date': datetime.datetime.now().strftime('%B %d, %Y'),
        'revision': args.revision
    }
    
    converter = DocConverter(args.dir, args.output, args.landscape, author_info)
    converter.generate_pdf()


if __name__ == "__main__":
    main()