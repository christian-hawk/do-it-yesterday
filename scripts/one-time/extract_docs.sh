#!/bin/bash

# Create output directory
OUTPUT_DIR="/Volumes/work/projects/teammateai/q-and-c/repos/tai-quality-and-compliance/docs/internal_docs_extracted"
mkdir -p "$OUTPUT_DIR"

# Extract PDF files
echo "Extracting PDF files..."
find /Volumes/work/projects/teammateai/q-and-c/repos/tai-quality-and-compliance/docs/internal_docs -name "*.pdf" | while read pdf_file; do
  base_name=$(basename "$pdf_file" .pdf)
  dir_name=$(dirname "$pdf_file")
  rel_dir="${dir_name#/Volumes/work/projects/teammateai/q-and-c/repos/tai-quality-and-compliance/docs/internal_docs/}"
  
  # Create subdirectory in output directory
  mkdir -p "$OUTPUT_DIR/$rel_dir"
  
  # Convert PDF to text
  pdftotext -layout "$pdf_file" "$OUTPUT_DIR/$rel_dir/$base_name.txt"
  echo "Extracted: $pdf_file -> $OUTPUT_DIR/$rel_dir/$base_name.txt"
done

# Extract DOCX files
echo "Extracting DOCX files..."
find /Volumes/work/projects/teammateai/q-and-c/repos/tai-quality-and-compliance/docs/internal_docs -name "*.docx" | while read docx_file; do
  base_name=$(basename "$docx_file" .docx)
  dir_name=$(dirname "$docx_file")
  rel_dir="${dir_name#/Volumes/work/projects/teammateai/q-and-c/repos/tai-quality-and-compliance/docs/internal_docs/}"
  
  # Create subdirectory in output directory
  mkdir -p "$OUTPUT_DIR/$rel_dir"
  
  # Convert DOCX to text using textutil (for macOS)
  textutil -convert txt -output "$OUTPUT_DIR/$rel_dir/$base_name.txt" "$docx_file"
  echo "Extracted: $docx_file -> $OUTPUT_DIR/$rel_dir/$base_name.txt"
done

echo "Extraction complete. Files saved to $OUTPUT_DIR"