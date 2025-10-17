#!/usr/bin/env python3
"""Generate sample test PDFs for E2E testing."""

from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from reportlab.lib.units import inch
import os


def create_invoice_pdf(output_path: str) -> None:
    """Create a simple single-page invoice PDF."""
    c = canvas.Canvas(output_path, pagesize=letter)
    width, height = letter

    # Title
    c.setFont("Helvetica-Bold", 20)
    c.drawString(1 * inch, height - 1 * inch, "INVOICE")

    # Invoice details
    c.setFont("Helvetica", 12)
    c.drawString(1 * inch, height - 1.5 * inch, "Invoice Number: INV-2024-001")
    c.drawString(1 * inch, height - 1.8 * inch, "Date: 2024-10-01")
    c.drawString(1 * inch, height - 2.1 * inch, "Due Date: 2024-10-31")

    # Vendor info
    c.setFont("Helvetica-Bold", 12)
    c.drawString(1 * inch, height - 2.7 * inch, "From:")
    c.setFont("Helvetica", 10)
    c.drawString(1 * inch, height - 3.0 * inch, "ABC Corporation")
    c.drawString(1 * inch, height - 3.2 * inch, "123 Business St")
    c.drawString(1 * inch, height - 3.4 * inch, "San Francisco, CA 94102")

    # Customer info
    c.setFont("Helvetica-Bold", 12)
    c.drawString(4 * inch, height - 2.7 * inch, "To:")
    c.setFont("Helvetica", 10)
    c.drawString(4 * inch, height - 3.0 * inch, "XYZ Company")
    c.drawString(4 * inch, height - 3.2 * inch, "456 Client Ave")
    c.drawString(4 * inch, height - 3.4 * inch, "New York, NY 10001")

    # Line items
    c.setFont("Helvetica-Bold", 12)
    c.drawString(1 * inch, height - 4.2 * inch, "Description")
    c.drawString(4.5 * inch, height - 4.2 * inch, "Quantity")
    c.drawString(5.5 * inch, height - 4.2 * inch, "Price")
    c.drawString(6.5 * inch, height - 4.2 * inch, "Total")

    c.line(1 * inch, height - 4.3 * inch, 7 * inch, height - 4.3 * inch)

    c.setFont("Helvetica", 10)
    c.drawString(1 * inch, height - 4.6 * inch, "Professional Services")
    c.drawString(4.75 * inch, height - 4.6 * inch, "10")
    c.drawString(5.5 * inch, height - 4.6 * inch, "$150.00")
    c.drawString(6.5 * inch, height - 4.6 * inch, "$1,500.00")

    c.drawString(1 * inch, height - 4.9 * inch, "Cloud Hosting")
    c.drawString(4.75 * inch, height - 4.9 * inch, "1")
    c.drawString(5.5 * inch, height - 4.9 * inch, "$500.00")
    c.drawString(6.5 * inch, height - 4.9 * inch, "$500.00")

    # Total
    c.line(1 * inch, height - 5.2 * inch, 7 * inch, height - 5.2 * inch)
    c.setFont("Helvetica-Bold", 12)
    c.drawString(5.5 * inch, height - 5.5 * inch, "Subtotal:")
    c.drawString(6.5 * inch, height - 5.5 * inch, "$2,000.00")
    c.drawString(5.5 * inch, height - 5.8 * inch, "Tax (8.5%):")
    c.drawString(6.5 * inch, height - 5.8 * inch, "$170.00")
    c.drawString(5.5 * inch, height - 6.1 * inch, "Total:")
    c.drawString(6.5 * inch, height - 6.1 * inch, "$2,170.00")

    c.save()
    print(f"Created invoice PDF: {output_path}")


def create_contract_pdf(output_path: str) -> None:
    """Create a multi-page contract PDF."""
    c = canvas.Canvas(output_path, pagesize=letter)
    width, height = letter

    # Page 1
    c.setFont("Helvetica-Bold", 18)
    c.drawString(1 * inch, height - 1 * inch, "SERVICE AGREEMENT")

    c.setFont("Helvetica", 11)
    c.drawString(1 * inch, height - 1.5 * inch, "Agreement Number: CONTRACT-2024-456")
    c.drawString(1 * inch, height - 1.8 * inch, "Effective Date: October 1, 2024")
    c.drawString(1 * inch, height - 2.1 * inch, "Expiration Date: September 30, 2025")

    c.setFont("Helvetica-Bold", 12)
    c.drawString(1 * inch, height - 2.7 * inch, "PARTIES")
    c.setFont("Helvetica", 10)

    text = """This Service Agreement ('Agreement') is entered into as of October 1, 2024,
between ABC Corporation ('Provider'), a corporation organized under the laws of California,
with principal offices at 123 Business St, San Francisco, CA 94102, and XYZ Company
('Client'), a corporation organized under the laws of New York, with principal offices at
456 Client Ave, New York, NY 10001."""

    y_position = height - 3.1 * inch
    for line in text.split('\n'):
        c.drawString(1 * inch, y_position, line.strip())
        y_position -= 0.2 * inch

    c.setFont("Helvetica-Bold", 12)
    c.drawString(1 * inch, y_position - 0.3 * inch, "1. SCOPE OF SERVICES")
    c.setFont("Helvetica", 10)

    scope_text = """Provider agrees to deliver professional consulting services including software
development, system architecture design, and technical advisory services as detailed in
the attached Statement of Work (SOW). Services will be performed remotely and on-site
as mutually agreed upon by both parties."""

    y_position -= 0.6 * inch
    for line in scope_text.split('\n'):
        c.drawString(1 * inch, y_position, line.strip())
        y_position -= 0.2 * inch

    c.setFont("Helvetica-Bold", 12)
    c.drawString(1 * inch, y_position - 0.3 * inch, "2. COMPENSATION")
    c.setFont("Helvetica", 10)

    comp_text = """Client agrees to pay Provider a total contract value of $150,000 USD for the services
described herein. Payment shall be made in monthly installments of $12,500 USD, due on
the first business day of each month. Invoices will be submitted electronically and payment
is due within 30 days of invoice date."""

    y_position -= 0.6 * inch
    for line in comp_text.split('\n'):
        c.drawString(1 * inch, y_position, line.strip())
        y_position -= 0.2 * inch

    # Page 2
    c.showPage()
    c.setFont("Helvetica-Bold", 12)
    c.drawString(1 * inch, height - 1 * inch, "3. TERM AND TERMINATION")
    c.setFont("Helvetica", 10)

    term_text = """This Agreement shall commence on October 1, 2024, and continue for a period of twelve
(12) months unless earlier terminated. Either party may terminate this Agreement with
thirty (30) days written notice. In the event of termination, Client shall pay for all
services performed through the termination date."""

    y_position = height - 1.4 * inch
    for line in term_text.split('\n'):
        c.drawString(1 * inch, y_position, line.strip())
        y_position -= 0.2 * inch

    c.setFont("Helvetica-Bold", 12)
    c.drawString(1 * inch, y_position - 0.3 * inch, "4. CONFIDENTIALITY")
    c.setFont("Helvetica", 10)

    conf_text = """Both parties agree to maintain confidentiality of all proprietary information exchanged
during the term of this Agreement. Confidential information includes business plans,
technical data, customer lists, and financial information. This obligation survives
termination of the Agreement for a period of three (3) years."""

    y_position -= 0.6 * inch
    for line in conf_text.split('\n'):
        c.drawString(1 * inch, y_position, line.strip())
        y_position -= 0.2 * inch

    c.setFont("Helvetica-Bold", 12)
    c.drawString(1 * inch, y_position - 0.3 * inch, "5. INTELLECTUAL PROPERTY")
    c.setFont("Helvetica", 10)

    ip_text = """All work product created by Provider under this Agreement shall become the exclusive
property of Client upon full payment. Provider retains the right to use general knowledge
and experience gained during the engagement for other clients."""

    y_position -= 0.6 * inch
    for line in ip_text.split('\n'):
        c.drawString(1 * inch, y_position, line.strip())
        y_position -= 0.2 * inch

    # Signatures
    c.setFont("Helvetica-Bold", 12)
    c.drawString(1 * inch, height - 8 * inch, "SIGNATURES")
    c.setFont("Helvetica", 10)
    c.drawString(1 * inch, height - 8.5 * inch, "Provider: ________________________")
    c.drawString(1 * inch, height - 9 * inch, "Date: October 1, 2024")

    c.drawString(4 * inch, height - 8.5 * inch, "Client: ________________________")
    c.drawString(4 * inch, height - 9 * inch, "Date: October 1, 2024")

    c.save()
    print(f"Created contract PDF: {output_path}")


def create_form_pdf(output_path: str) -> None:
    """Create a structured form PDF."""
    c = canvas.Canvas(output_path, pagesize=letter)
    width, height = letter

    # Title
    c.setFont("Helvetica-Bold", 18)
    c.drawString(1 * inch, height - 1 * inch, "EMPLOYEE INFORMATION FORM")

    c.setFont("Helvetica", 10)
    c.drawString(1 * inch, height - 1.4 * inch, "Form ID: EMP-FORM-2024-789")
    c.drawString(1 * inch, height - 1.6 * inch, "Date: October 1, 2024")

    # Personal Information Section
    c.setFont("Helvetica-Bold", 12)
    c.drawString(1 * inch, height - 2.2 * inch, "PERSONAL INFORMATION")

    c.setFont("Helvetica", 10)
    fields = [
        ("First Name:", "John"),
        ("Last Name:", "Smith"),
        ("Employee ID:", "EMP12345"),
        ("Date of Birth:", "1990-05-15"),
        ("Social Security Number:", "XXX-XX-6789"),
        ("Email:", "john.smith@company.com"),
        ("Phone:", "(555) 123-4567"),
    ]

    y_position = height - 2.6 * inch
    for label, value in fields:
        c.setFont("Helvetica-Bold", 10)
        c.drawString(1 * inch, y_position, label)
        c.setFont("Helvetica", 10)
        c.drawString(2.5 * inch, y_position, value)
        y_position -= 0.25 * inch

    # Address Section
    c.setFont("Helvetica-Bold", 12)
    c.drawString(1 * inch, y_position - 0.3 * inch, "ADDRESS INFORMATION")

    y_position -= 0.7 * inch
    address_fields = [
        ("Street Address:", "789 Employee Lane"),
        ("City:", "Boston"),
        ("State:", "MA"),
        ("Zip Code:", "02101"),
        ("Country:", "USA"),
    ]

    for label, value in address_fields:
        c.setFont("Helvetica-Bold", 10)
        c.drawString(1 * inch, y_position, label)
        c.setFont("Helvetica", 10)
        c.drawString(2.5 * inch, y_position, value)
        y_position -= 0.25 * inch

    # Employment Details
    c.setFont("Helvetica-Bold", 12)
    c.drawString(1 * inch, y_position - 0.3 * inch, "EMPLOYMENT DETAILS")

    y_position -= 0.7 * inch
    employment_fields = [
        ("Position:", "Senior Software Engineer"),
        ("Department:", "Engineering"),
        ("Start Date:", "2024-10-15"),
        ("Employment Type:", "Full-time"),
        ("Salary:", "$120,000.00"),
        ("Manager:", "Jane Doe"),
    ]

    for label, value in employment_fields:
        c.setFont("Helvetica-Bold", 10)
        c.drawString(1 * inch, y_position, label)
        c.setFont("Helvetica", 10)
        c.drawString(2.5 * inch, y_position, value)
        y_position -= 0.25 * inch

    # Emergency Contact
    c.setFont("Helvetica-Bold", 12)
    c.drawString(1 * inch, y_position - 0.3 * inch, "EMERGENCY CONTACT")

    y_position -= 0.7 * inch
    emergency_fields = [
        ("Contact Name:", "Sarah Smith"),
        ("Relationship:", "Spouse"),
        ("Phone:", "(555) 987-6543"),
    ]

    for label, value in emergency_fields:
        c.setFont("Helvetica-Bold", 10)
        c.drawString(1 * inch, y_position, label)
        c.setFont("Helvetica", 10)
        c.drawString(2.5 * inch, y_position, value)
        y_position -= 0.25 * inch

    # Signature
    c.setFont("Helvetica-Bold", 10)
    c.drawString(1 * inch, height - 9.5 * inch, "Employee Signature: _______________________")
    c.drawString(1 * inch, height - 10 * inch, "Date: October 1, 2024")

    c.save()
    print(f"Created form PDF: {output_path}")


if __name__ == "__main__":
    fixtures_dir = os.path.dirname(os.path.abspath(__file__))
    pdfs_dir = os.path.join(fixtures_dir, "pdfs")

    # Ensure pdfs directory exists
    os.makedirs(pdfs_dir, exist_ok=True)

    # Generate test PDFs
    create_invoice_pdf(os.path.join(pdfs_dir, "invoice.pdf"))
    create_contract_pdf(os.path.join(pdfs_dir, "contract.pdf"))
    create_form_pdf(os.path.join(pdfs_dir, "form.pdf"))

    print("\nAll test PDFs generated successfully!")
    print(f"PDFs location: {pdfs_dir}")
