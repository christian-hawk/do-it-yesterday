# Markdown to PDF Converter

This tool converts the Q&C documentation Markdown files to a single comprehensive PDF document, following the navigation structure defined in the NAVIGATION.md files.

## Features

- Automatically follows document ordering from NAVIGATION.md files
- Creates a table of contents
- Embeds images directly in the PDF
- Converts internal markdown links to PDF anchors
- Preserves formatting, tables, and code blocks

## Requirements

Install the required dependencies:

```bash
pip install markdown weasyprint beautifulsoup4
```

Note: WeasyPrint has additional system dependencies:

- **macOS**: `brew install cairo pango gdk-pixbuf libffi`
- **Ubuntu/Debian**: `apt-get install build-essential python3-dev python3-pip python3-setuptools python3-wheel python3-cffi libcairo2 libpango-1.0-0 libpangocairo-1.0-0 libgdk-pixbuf2.0-0 libffi-dev shared-mime-info`
- **Windows**: See [WeasyPrint documentation](https://doc.courtbouillon.org/weasyprint/stable/first_steps.html#windows)

## Usage

Run the script from the docs directory:

```bash
python md_to_pdf.py
```

### Options

- `--dir`: Base directory containing documentation (default: current directory)
- `--output`: Output PDF filename (default: documentation.pdf)
- `--landscape`: Use landscape orientation for better handling of wide content like ASCII tables
- `--author`: Author name (default: Maciej Krupowies)
- `--email`: Author email (default: maciej.krupowies@teammateai.com)
- `--title`: Author title (default: Solutions Architect)
- `--revision`: Document revision number (default: 1.0)

Example with options:

```bash
python md_to_pdf.py --dir /path/to/docs --output custom_name.pdf --landscape --author "Jane Doe" --email "jane@example.com" --revision "2.1"
```

## How It Works

1. The script first reads the main NAVIGATION.md file to determine document order
2. It then checks for modules/NAVIGATION.md to add additional documents
3. Each Markdown file is converted to HTML
4. Images are embedded directly in the PDF as base64
5. Internal links are converted to PDF anchors
6. A table of contents is generated
7. The final PDF is created with proper styling and page breaks