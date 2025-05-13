#!/usr/bin/env python3
"""
Markdown to PDF Converter for Documentation

This script converts a set of Markdown files into a single PDF document,
following the navigation structure defined in NAVIGATION.md files.
It aims to provide a high-quality export with proper image embedding,
link handling, and code block rendering.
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

try:
    import mdx_breakless_lists
except ImportError:
    print("Warning: mdx_breakless_lists extension not installed. Some lists may not render correctly.")
    print("Install with: pip install mdx_breakless_lists")

class MarkdownToPdfConverter:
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
                'name': 'Author Name', # Placeholder
                'email': 'author@example.com', # Placeholder
                'title': 'Document Title', # Placeholder
                'date': datetime.datetime.now().strftime('%B %d, %Y'),
                'revision': '1.0',
            }
        else:
            self.author_info = author_info

    def extract_navigation_order(self, navigation_file):
        """Extract file paths from navigation markdown in order they appear"""
        try:
            with open(navigation_file, 'r', encoding='utf-8') as f:
                content = f.read()
        except FileNotFoundError:
            print(f"Error: Navigation file not found at {navigation_file}")
            return []

        # Find all markdown links ending in .md
        links = re.findall(r'\[.*?\]\((.*?\.md)\)', content)

        unique_links = []
        seen = set()
        missing_files = []

        for link in links:
            # Normalize and resolve path relative to the navigation file's directory
            norm_path = os.path.normpath(link)
            if not os.path.isabs(norm_path):
                norm_path = os.path.join(os.path.dirname(navigation_file), norm_path)

            abs_path = os.path.abspath(norm_path)

            # Only add files that exist, are not the navigation file itself, and haven't been added
            if os.path.exists(abs_path) and abs_path not in seen and os.path.basename(abs_path).lower() != 'navigation.md':
                seen.add(abs_path)
                unique_links.append(abs_path)
            elif not os.path.exists(abs_path):
                missing_files.append(link) # Store original link for reporting

        if missing_files:
            print(f"Warning: Skipping non-existent files referenced in {os.path.basename(navigation_file)}:")
            for f in missing_files:
                print(f"  - {f}")
            print("")

        return unique_links

    def _post_process_html(self, soup):
        """Process the generated HTML to fix non-standard markdown lists and formatting issues."""
        # Process paragraphs that contain lists
        self._process_paragraphs_with_lists(soup)
        
        # Process list items that contain nested lists
        self._process_nested_lists(soup)
        
        # Process workflow stages and process flow sections
        self._process_workflow_stages(soup)
        
        # Process tables for better formatting
        self._process_tables(soup)
        
        return soup
        
    def _process_workflow_stages(self, soup):
        """Special handler for workflow stages and process flow sections"""
        # Process "Stage Definition:" and "Required Documents:" sections
        for p in soup.find_all('p'):
            text = p.get_text()
            if text.strip().startswith(('Stage Definition:', 'Required Documents:', 'Process Flow:')):
                # These paragraphs often contain dash-separated lists that should be formatted better
                parts = text.split(' - ')
                if len(parts) > 1:
                    # Create a definition list or unordered list as appropriate
                    title = parts[0].strip()
                    items = [item.strip() for item in parts[1:]]
                    
                    # Create a header for the section
                    header = soup.new_tag('strong')
                    header.string = title
                    
                    # Create a list for the items
                    list_tag = soup.new_tag('ul')
                    for item in items:
                        li = soup.new_tag('li')
                        li.string = item
                        list_tag.append(li)
                    
                    # Replace the paragraph with header and list
                    p.clear()
                    p.append(header)
                    p.append(soup.new_tag('br'))
                    p.append(list_tag)
                    
        # Process Process Flow numbered items
        for p in soup.find_all('p'):
            text = p.get_text()
            if 'Process Flow:' in text and re.search(r'\d+\.', text):
                # Find numbered items and convert to ordered list
                items = re.split(r'(\d+\.)', text)
                if len(items) > 2:  # We have at least one numbered item
                    # First part is intro text
                    intro = items[0].strip()
                    
                    # Create ordered list for numbered items
                    ol = soup.new_tag('ol')
                    
                    # Process the split items (odd indices are numbers, even indices are content)
                    current_item = None
                    for i in range(1, len(items)):
                        if i % 2 == 1:  # Number part
                            if current_item:
                                li = soup.new_tag('li')
                                li.string = current_item.strip()
                                ol.append(li)
                            current_item = ""
                        else:  # Content part
                            current_item = items[i].strip()
                    
                    # Add the last item if exists
                    if current_item:
                        li = soup.new_tag('li')
                        li.string = current_item.strip()
                        ol.append(li)
                    
                    # Replace paragraph with intro and ordered list
                    p.clear()
                    if intro:
                        p.append(intro)
                        p.append(soup.new_tag('br'))
                    p.append(ol)
        
    def _process_paragraphs_with_lists(self, soup):
        """Convert paragraphs containing list-like content into proper HTML lists"""
        for p_tag in soup.find_all('p'):
            text = p_tag.get_text()
            lines = text.splitlines()
            
            # Check if this paragraph contains list-like items
            list_items = []
            is_ordered = None
            is_list = False
            
            for line in lines:
                stripped_line = line.strip()
                if stripped_line.startswith(('* ', '- ', '+ ')):
                    list_items.append(stripped_line[2:].strip())
                    if is_ordered is None:
                        is_ordered = False
                    is_list = True
                elif re.match(r'^\d+\.\s+', stripped_line):
                    list_items.append(re.sub(r'^\d+\.\s+', '', stripped_line).strip())
                    if is_ordered is None:
                        is_ordered = True
                    is_list = True
                elif stripped_line and is_list:
                    # This line doesn't match list pattern but we're in a list context
                    # If it's indented, consider it part of the previous item
                    if line.startswith('    ') and list_items:
                        list_items[-1] += ' ' + stripped_line
                    else:
                        # Otherwise treat as normal content
                        list_items.append(stripped_line)
            
            # If we found list items, replace the paragraph with a proper list
            if list_items and is_ordered is not None:
                new_list_tag = soup.new_tag('ol' if is_ordered else 'ul')
                
                for item_text in list_items:
                    li = soup.new_tag('li')
                    # Use a method that properly handles HTML entities
                    try:
                        # Try to parse item_text for any HTML content
                        fragment = BeautifulSoup(f"<div>{item_text}</div>", 'html.parser')
                        li.append(fragment.div.decode_contents())
                    except:
                        # Fallback to simple string if parsing fails
                        li.string = item_text
                    new_list_tag.append(li)
                
                p_tag.replace_with(new_list_tag)
    
    def _process_nested_lists(self, soup):
        """Process list items containing nested list-like content"""
        for li_tag in soup.find_all('li'):
            # Find paragraphs within list items
            for p_tag in li_tag.find_all('p'):
                text = p_tag.get_text()
                lines = text.splitlines()
                
                list_items = []
                is_ordered = None
                is_list = False
                
                # Similar logic as above but for paragraphs within list items
                for line in lines:
                    stripped_line = line.strip()
                    if stripped_line.startswith(('* ', '- ', '+ ')):
                        list_items.append(stripped_line[2:].strip())
                        if is_ordered is None:
                            is_ordered = False
                        is_list = True
                    elif re.match(r'^\d+\.\s+', stripped_line):
                        list_items.append(re.sub(r'^\d+\.\s+', '', stripped_line).strip())
                        if is_ordered is None:
                            is_ordered = True
                        is_list = True
                    elif stripped_line and is_list:
                        # Non-list content in list context
                        if line.startswith('    ') and list_items:
                            list_items[-1] += ' ' + stripped_line
                        else:
                            list_items.append(stripped_line)
                
                # If we found list items, replace with proper nested list
                if list_items and is_ordered is not None:
                    new_list_tag = soup.new_tag('ol' if is_ordered else 'ul')
                    
                    for item_text in list_items:
                        li = soup.new_tag('li')
                        li.string = item_text
                        new_list_tag.append(li)
                    
                    p_tag.replace_with(new_list_tag)
                    
            # Special case: Find paragraphs following strong tags within list items
            # This targets patterns like "**Key Property:** - Item 1\n - Item 2"
            for strong_tag in li_tag.find_all('strong'):
                sibling = strong_tag.find_next_sibling()
                if sibling and (sibling.name == 'p' or sibling.name is None):
                    text = sibling.get_text() if sibling.name == 'p' else str(sibling)
                    lines = text.splitlines()
                    
                    list_items = []
                    is_ordered = False
                    
                    for line in lines:
                        stripped_line = line.strip()
                        if stripped_line.startswith(('* ', '- ', '+ ')):
                            list_items.append(stripped_line[2:].strip())
                            is_ordered = False
                        elif re.match(r'^\d+\.\s+', stripped_line):
                            list_items.append(re.sub(r'^\d+\.\s+', '', stripped_line).strip())
                            is_ordered = True
                    
                    if list_items:
                        new_list_tag = soup.new_tag('ol' if is_ordered else 'ul')
                        
                        for item_text in list_items:
                            li = soup.new_tag('li')
                            li.string = item_text
                            new_list_tag.append(li)
                        
                        if sibling.name == 'p':
                            sibling.replace_with(new_list_tag)
                        else:
                            new_list_tag.append(sibling)
                            sibling.replace_with(new_list_tag)
    
    def _process_tables(self, soup):
        """Enhance tables for better display"""
        for table in soup.find_all('table'):
            # Add a class for styling
            table['class'] = table.get('class', []) + ['styled-table']
            
            # Ensure first row is treated as header if it doesn't have th tags
            first_tr = table.find('tr')
            if first_tr and not first_tr.find('th'):
                for td in first_tr.find_all('td'):
                    th = soup.new_tag('th')
                    th.string = td.get_text()
                    td.replace_with(th)

    def process_markdown_file(self, file_path):
        """Convert a markdown file to HTML and process its content"""
        if file_path in self.processed_files:
            return None

        self.processed_files.add(file_path)

        if not os.path.exists(file_path):
            print(f"Warning: File {file_path} not found")
            return None

        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                md_content = f.read()
        except Exception as e:
            print(f"Error reading file {file_path}: {e}")
            return None

        # Convert markdown to HTML with extensions
        # Add 'meta' extension to potentially extract metadata like title if needed later
        try:
            extensions = ['tables', 'fenced_code', 'codehilite', 'toc', 'meta']
            if 'mdx_breakless_lists' in globals():
                extensions.append('mdx_breakless_lists')
            html = markdown.markdown(
                md_content,
                extensions=extensions
            )
        except Exception as e:
            print(f"Error converting markdown to HTML: {e}")
            # Fallback to basic markdown conversion
            html = markdown.markdown(md_content)

        # Process the HTML with BeautifulSoup
        soup = BeautifulSoup(html, 'html.parser')

        # Extract title for TOC - prefer h1, fallback to filename
        title = None
        h1 = soup.find('h1')
        if h1:
            title = h1.text.strip()
        else:
            # Use filename if no H1, remove .md extension
            title = os.path.basename(file_path).replace('.md', '').replace('.MD', '').strip()
            if not title:
                 title = "Untitled Page"

        # Add to table of contents (page number will be added during PDF generation)
        # Store a tuple of (title, file_path) for now, page number will be resolved later
        self.toc.append((title, file_path))

        # Process images (implementation placeholder)
        self._process_images(soup, file_path)

        # Process internal links (implementation placeholder)
        self._process_links(soup, file_path)

        # Process code blocks for better display (implementation placeholder)
        self._process_code_blocks(soup)
        
        # Apply post-processing to fix lists and other formatting issues
        self._post_process_html(soup)

        # Add page break div after content (except possibly the last file)
        # We will handle the last page break exclusion during final HTML assembly
        page_break = soup.new_tag('div')
        page_break['class'] = 'page-break'
        soup.append(page_break)

        processed_html = str(soup)
        self.html_content.append(processed_html)

        return processed_html

    def _process_images(self, soup, current_file):
        """Handle image paths and embed them using data URIs"""
        for img in soup.find_all('img'):
            src = img.get('src', '')
            if not src:
                continue

            # Handle relative paths by making them absolute based on the current markdown file's directory
            if not os.path.isabs(src) and not src.startswith(('http://', 'https://')):
                # Construct the absolute path to the image
                img_path = os.path.join(os.path.dirname(current_file), src)
                img_path = os.path.abspath(img_path)
            else:
                # Use absolute paths or external URLs directly
                img_path = src

            # Embed local images as data URIs
            if os.path.exists(img_path) and not img_path.startswith(('http://', 'https://')):
                try:
                    # Determine image type from file extension
                    img_type = os.path.splitext(img_path)[1][1:].lower()
                    if img_type == 'jpg': # Common alternative for jpeg
                        img_type = 'jpeg'
                    # Add other common types if necessary, e.g., png, gif, svg

                    # Read and encode image data
                    with open(img_path, 'rb') as f:
                        img_data = base64.b64encode(f.read()).decode('utf-8')

                    # Update the src attribute to the data URI
                    img['src'] = f"data:image/{img_type};base64,{img_data}"
                    print(f"Embedded image: {src} from {img_path}")
                except Exception as e:
                    print(f"Warning: Could not embed image {img_path} referenced in {current_file}: {e}")
                    # Optionally remove the img tag or replace with a broken image placeholder
                    img.decompose() # Remove the tag
            elif not img_path.startswith(('http://', 'https://')):
                 print(f"Warning: Local image file not found: {img_path} referenced in {current_file}")
                 img.decompose() # Remove the tag if local file not found
            # External images (http/https) are left as is, WeasyPrint handles them if online

    def _process_links(self, soup, current_file):
        """Process internal links pointing to other markdown files"""
        for a in soup.find_all('a'):
            href = a.get('href', '')
            if not href:
                continue

            # Check if it's a link to a markdown file
            if href.endswith('.md') or href.endswith('.MD'):
                # Handle relative paths to make them absolute
                if not os.path.isabs(href) and not href.startswith(('http://', 'https://')):
                    link_path = os.path.join(os.path.dirname(current_file), href)
                    link_path = os.path.abspath(link_path)
                else:
                    link_path = href # Assume absolute path or external link

                # For internal links that point to processed markdown files, convert to anchor links
                # The anchor name will be based on the filename without extension
                if os.path.exists(link_path) and link_path in self.processed_files:
                     anchor_name = os.path.basename(link_path).replace('.md', '').replace('.MD', '')
                     a['href'] = f"#{anchor_name}"
                     print(f"Converted internal link {href} to anchor #{anchor_name}")
                elif not link_path.startswith(('http://', 'https://')):
                    print(f"Warning: Internal link to non-existent or unprocessed file: {href} referenced in {current_file}")
                    # Optionally remove the link or mark it as broken
                    a.unwrap() # Remove the <a> tag but keep its content
            # External links (http/https) are left as is

    def _process_code_blocks(self, soup):
        """Enhance code blocks for better display, including basic ASCII art detection"""
        for pre in soup.find_all('pre'):
            code = pre.find('code')
            if code:
                content = code.get_text()

                # Simple check for potential ASCII art based on character patterns
                is_ascii_art = False
                if '█' in content or any(c in content for c in ['┌', '┐', '┘', '└', '─', '│', '├', '┤', '┬', '┴', '+', '-', '|']) or any(line.count('|') > 1 for line in content.splitlines()):
                     is_ascii_art = True

                if is_ascii_art:
                    # Add a class for specific styling in CSS
                    pre['class'] = pre.get('class', []) + ['ascii-art-block']
                    print("Detected and marked a potential ASCII art block.")

                # Add a class for all code blocks for general styling
                pre['class'] = pre.get('class', []) + ['code-block']

    def create_cover_page(self):
        """Generate HTML for the cover page"""
        cover_html = f"""
        <div class="cover-page">
            <h1>Q&C Platform Documentation</h1>
            <p class="author-info">Author: {self.author_info.get('name', 'N/A')}</p>
            <p class="author-info">Email: {self.author_info.get('email', 'N/A')}</p>
            <p class="author-info">Title: {self.author_info.get('title', 'N/A')}</p>
            <p class="author-info">Date: {self.author_info.get('date', 'N/A')}</p>
            <p class="author-info">Revision: {self.author_info.get('revision', 'N/A')}</p>
        </div>
        """
        return cover_html

    def generate_toc_html(self):
        """Generate HTML for the table of contents"""
        if not self.toc:
            return ""

        toc_html = "<div class=\"toc-container\">\n"
        toc_html += "<h2>Table of Contents</h2>\n"
        toc_html += "<ul class=\"toc\">\n"

        # Assuming the order in self.toc is the display order
        for title, file_path in self.toc:
            # Generate anchor name from file_path, consistent with _process_links
            anchor_name = os.path.basename(file_path).replace('.md', '').replace('.MD', '')
            # Add list item with a link to the anchor
            toc_html += f'<li><a href="#{anchor_name}">{title}</a></li>\n'

        toc_html += "</ul>\n"
        toc_html += "</div>\n"

        # Add a page break after the table of contents
        toc_html += '<div class="page-break"></div>\n'

        return toc_html

    def generate_pdf(self):
        """Generate the final PDF document"""
        # Find the NAVIGATION.md file in the base directory
        navigation_file_path = os.path.join(self.base_dir, 'NAVIGATION.md')
        if not os.path.exists(navigation_file_path):
            print(f"Error: NAVIGATION.md not found in the base directory: {self.base_dir}")
            return

        # Extract the list of markdown files to process from main NAVIGATION.md
        files_to_process = self.extract_navigation_order(navigation_file_path)
        
        # Check for modules/NAVIGATION.md and add those files too
        modules_navigation_path = os.path.join(self.base_dir, 'modules', 'NAVIGATION.md')
        if os.path.exists(modules_navigation_path):
            print(f"Found modules NAVIGATION.md, processing additional files...")
            module_files = self.extract_navigation_order(modules_navigation_path)
            files_to_process.extend(module_files)
        
        if not files_to_process:
            print("No markdown files found to process based on NAVIGATION.md.")
            return

        # Process each markdown file
        for file_path in files_to_process:
            self.process_markdown_file(file_path)

        # Generate cover page HTML
        cover_html = self.create_cover_page()

        # Generate Table of Contents HTML
        toc_html = self.generate_toc_html()

        # Combine all processed HTML content
        # Exclude the page break after the last file's content
        combined_html_content = "".join(self.html_content)
        if combined_html_content.endswith('<div class="page-break"></div>\n'):
             combined_html_content = combined_html_content[:-len('<div class="page-break"></div>\n')]

        # Determine page size based on landscape mode
        page_size = 'A4 landscape' if self.landscape else 'A4'

        # Define the CSS styles for the PDF
        css_string = f"""
        @page {{
            size: {page_size};
            margin: 0.8cm;
            @top-left {{ content: element(header) }}
            @bottom-right {{ content: element(footer) }}
        }}
        @page :first {{
            @top-left {{ content: none }}
            @bottom-right {{ content: none }}
        }}

        body {{
            font-family: Arial, sans-serif;
            line-height: 1.4;
            margin: 0;
            padding: 0;
            color: #333;
            font-size: 10pt;
        }}

        .cover-page {{
            page-break-after: always;
            text-align: center;
            margin-top: 12%;
            padding: 1.5cm;
        }}

        .cover-page h1 {{
            font-size: 2.5em;
            margin-bottom: 20px;
            color: #00468c;
        }}

        .author-info {{
            font-size: 1.1em;
            margin-bottom: 6px;
            color: #555;
        }}

        .toc-container {{
             margin-top: 3cm;
             margin-bottom: 1.5cm;
             padding: 0 1.5cm;
        }}

        .toc-container h2 {{
            text-align: center;
            font-size: 1.7em;
            margin-bottom: 20px;
            color: #00468c;
        }}

        .toc {{
            list-style-type: none;
            padding-left: 0;
        }}

        .toc li {{
            margin-bottom: 6px;
            font-size: 0.95em;
        }}

        .toc a {{
            text-decoration: none;
            color: #333;
             /* Add leader dots and page numbers in print media query */
        }}

        .content-container {{
            margin: 0.8cm;
        }}

        /* General heading styles */
        h1, h2, h3, h4, h5, h6 {{
            color: #333;
            margin-top: 18px;
            margin-bottom: 10px;
            padding-bottom: 3px;
            border-bottom: 1px solid #eee;
        }}

        h1 {{
            font-size: 18pt;
            color: #00468c;
            border-bottom: 2px solid #00468c;
        }}

        h2 {{
            font-size: 16pt;
            color: #00468c;
            border-bottom: 1.5px solid #00468c;
        }}

        h3 {{
            font-size: 14pt;
            color: #086db1;
        }}

        h4 {{
            font-size: 12pt;
            color: #3489cc;
        }}

        /* Paragraph and list item spacing */
        p {{
            margin-bottom: 10px;
            margin-top: 5px;
        }}

        ul, ol {{
            margin-bottom: 10px;
            margin-top: 5px;
            padding-left: 20px;
        }}

        li {{
            margin-bottom: 4px;
        }}

        strong, b {{
            font-weight: bold;
            color: #000; /* Ensure bold text is clearly visible */
        }}


        img {{
            max-width: 100%;
            height: auto;
            display: block;
            margin: 15px auto;
            border: 1px solid #ddd;
            padding: 3px;
        }}

        code {{
            background-color: #f5f5f5;
            padding: 1px 3px;
            border-radius: 3px;
            font-family: Consolas, Monaco, 'Andale Mono', 'Ubuntu Mono', monospace;
            font-size: 0.85em;
            color: #c7254e;
        }}

        pre {{
            background-color: #f5f5f5;
            padding: 10px;
            border-radius: 3px;
            overflow-x: auto;
            page-break-inside: avoid;
            border: 1px solid #e0e0e0;
            margin: 15px 0;
            font-family: Consolas, Monaco, 'Andale Mono', 'Ubuntu Mono', monospace;
            font-size: 0.85em;
            line-height: 1.4;
        }}

        pre code {{
            background-color: transparent;
            padding: 0;
            border-radius: 0;
            font-size: 1em; # Inherit from pre
            color: inherit; /* Inherit color from pre */
        }}

        table {{
            border-collapse: collapse;
            width: 100%;
            margin: 15px 0;
            page-break-inside: avoid;
            border: 1px solid #ddd;
            font-size: 0.9em;
        }}

        th, td {{
            border: 1px solid #ddd;
            padding: 8px 10px;
            text-align: left;
        }}

        th {{
            background-color: #f8f8f8;
            font-weight: bold;
            color: #555; /* Darker color for table headers */
        }}

        tr:nth-child(even){{
            background-color: #f9f9f9;
        }}

        .page-break {{
            page-break-after: always;
        }}

        /* Styles for ASCII art blocks */
        pre.ascii-art-block {{
            overflow-x: auto;
            max-width: 100%;
            font-family: monospace;
            page-break-inside: avoid;
            background-color: #f8f8f8;
            font-size: 0.65em;
            line-height: 1.1;
        }}

        pre.ascii-art-block code {{
            white-space: pre;
            overflow-x: auto;
            display: block;
            background-color: transparent;
            font-size: 0.8em;
            line-height: inherit;
        }}

         /* Ensure code within non-ascii pre wraps */
        pre.code-block:not(.ascii-art-block) code {{
            white-space: pre-wrap;
            word-break: break-word;
        }}

        /* Handle potential escaped HTML in code blocks */
        pre code .html-escape {{
            /* No specific styling, just ensure it's displayed correctly */
        }}



        /* Specific styles for workflow stages sections */
        p strong + ul, p strong + ol {{
            margin-top: 5px;
        }}

        /* Print Styles - Adjustments for print output */
        @media print {{
            /* Ensure code blocks that aren't ASCII art wrap correctly */
            pre.code-block:not(.ascii-art-block) {{
                white-space: pre-wrap;
                word-break: break-word;
            }}

            /* Allow ASCII art blocks to overflow if necessary, but keep font small */
            pre.ascii-art-block {{
                overflow-x: visible;
                font-size: 0.65em !important;
            }}

            pre.ascii-art-block code {{
                font-size: 1em !important;
            }}

            /* Table of contents formatting with leaders and page numbers */
            .toc li a {{
                display: flex;
                justify-content: space-between;
            }}
            .toc li a::after {{
                content: leader('.') target-counter(attr(href url), page);
                margin-left: 8px;
            }}

            /* Remove page breaks from the end of each section except before the first and after TOC */
            .page-break {{
                display: none;
            }}
            .toc-container + .page-break {{
                display: block;
            }}

            /* Ensure margins are applied correctly in print */
            body {{
                margin: 0;
                padding: 0;
            }}

            @page {{
                margin: 1.2cm;
            }}

        }}

        """

        # Combine cover, TOC, and content
        final_html_template = """
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <title>Documentation PDF</title>
            <style>
                {css_styles}
            </style>
        </head>
        <body>
            {cover}
            {toc}
            <div class="content-container">
                {content}
            </div>
        </body>
        </html>
        """

        final_html = final_html_template.format(
            css_styles=css_string,
            cover=cover_html,
            toc=toc_html,
            content=combined_html_content
        )

        # Create PDF using WeasyPrint
        try:
            HTML(string=final_html, base_url=self.base_dir).write_pdf(
                self.output_file,
                stylesheets=[CSS(string=f'@page {{ size: {page_size}; margin: 0.8cm; }}')]
            )
            print(f"PDF created successfully: {self.output_file}")
            print(f"Processed {len(self.processed_files)} files")
            print(f"Page orientation: {'Landscape' if self.landscape else 'Portrait'}")
        except Exception as e:
            print(f"Error generating PDF: {e}")
            print("Please ensure you have WeasyPrint installed (pip install weasyprint)")


def main():
    parser = argparse.ArgumentParser(description='Convert Markdown documentation to PDF')
    parser.add_argument('--dir', default='.', help='Base directory containing documentation (default: current directory)')
    parser.add_argument('--output', default='documentation.pdf', help='Output PDF filename (default: documentation.pdf)')
    parser.add_argument('--landscape', action='store_true', help='Use landscape orientation (default: portrait)')
    parser.add_argument('--author', default='Maciej Krupowies', help='Author name (default: Maciej Krupowies)')
    parser.add_argument('--email', default='maciej.krupowies@teammateai.com', help='Author email (default: maciej.krupowies@teammateai.com)')
    parser.add_argument('--title', default='Solutions Architect', help='Author title (default: Solutions Architect)')
    parser.add_argument('--revision', default='1.0', help='Document revision number (default: 1.0)')

    args = parser.parse_args()

    author_info = {
        'name': args.author,
        'email': args.email,
        'title': args.title,
        'revision': args.revision,
        'date': datetime.datetime.now().strftime('%B %d, %Y')
    }

    converter = MarkdownToPdfConverter(
        base_dir=args.dir,
        output_file=args.output,
        landscape=args.landscape,
        author_info=author_info if author_info else None
    )
    converter.generate_pdf()

if __name__ == "__main__":
    main() 