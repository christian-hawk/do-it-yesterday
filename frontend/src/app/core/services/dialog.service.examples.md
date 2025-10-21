# Dialog Service Usage Examples

This document provides examples of how to use the `DialogService` to replace native browser alerts and confirms with custom styled modals.

## Installation

The `DialogService` is already available in the core module. Just inject it into your component or service:

```typescript
import { DialogService } from '@app/core/services/dialog.service';

export class MyComponent {
    private dialogService = inject(DialogService);
    // ... or constructor injection:
    // constructor(private dialogService: DialogService) {}
}
```

## Basic Usage

### Alert Dialogs (Single Button)

#### Success Message
```typescript
// Replace: alert('Document uploaded successfully!');
await this.dialogService.success('Document uploaded successfully!');

// With custom title
await this.dialogService.success('Document uploaded successfully!', 'Upload Complete');
```

#### Error Message
```typescript
// Replace: alert('Failed to upload document');
await this.dialogService.error('Failed to upload document');

// With custom title
await this.dialogService.error('Invalid file format. Please upload a PDF file.', 'Upload Error');
```

#### Warning Message
```typescript
await this.dialogService.warning('This action cannot be undone.');

// With custom title
await this.dialogService.warning('Please save your changes before leaving.', 'Unsaved Changes');
```

#### Info Message
```typescript
await this.dialogService.info('Processing may take a few minutes.');

// With custom title
await this.dialogService.info('Your document has been queued for processing.', 'Document Queued');
```

### Confirmation Dialogs (Two Buttons)

#### Basic Confirmation
```typescript
// Replace: if (confirm('Are you sure you want to delete this?')) { ... }
const confirmed = await this.dialogService.confirm({
    message: 'Are you sure you want to delete this document?'
});

if (confirmed) {
    // User clicked "Confirm"
    this.deleteDocument();
}
```

#### Dangerous Action Confirmation
```typescript
const confirmed = await this.dialogService.confirm({
    title: 'Delete Shipment',
    message: 'Are you sure you want to delete this shipment? This action cannot be undone.',
    confirmLabel: 'Delete',
    cancelLabel: 'Cancel',
    type: 'danger'
});

if (confirmed) {
    this.deleteShipment();
}
```

#### Warning Confirmation
```typescript
const confirmed = await this.dialogService.confirm({
    title: 'Discard Changes',
    message: 'You have unsaved changes. Do you want to discard them?',
    confirmLabel: 'Discard',
    cancelLabel: 'Keep Editing',
    type: 'warning'
});

if (confirmed) {
    this.router.navigate(['/shipments']);
}
```

## Advanced Examples

### With Loading State
```typescript
async uploadDocument(file: File) {
    try {
        // Show loading in UI
        this.isUploading = true;

        await this.shipmentsService.uploadDocument(file);

        // Show success dialog
        await this.dialogService.success(
            'Your document has been uploaded and is being processed.',
            'Upload Successful'
        );

        this.loadShipment();
    } catch (error) {
        // Show error dialog
        await this.dialogService.error(
            error.message || 'Failed to upload document. Please try again.',
            'Upload Failed'
        );
    } finally {
        this.isUploading = false;
    }
}
```

### Chaining Confirmations
```typescript
async deleteMultipleDocuments() {
    const confirmed = await this.dialogService.confirm({
        title: 'Delete Documents',
        message: `Are you sure you want to delete ${this.selectedDocuments.length} documents?`,
        confirmLabel: 'Delete',
        type: 'danger'
    });

    if (!confirmed) return;

    try {
        await this.documentsService.deleteMany(this.selectedDocuments);
        await this.dialogService.success(
            `${this.selectedDocuments.length} documents deleted successfully.`
        );
        this.loadDocuments();
    } catch (error) {
        await this.dialogService.error(
            'Some documents could not be deleted. Please try again.'
        );
    }
}
```

### Validation Before Action
```typescript
async submitShipment() {
    // Check if all required documents are uploaded
    if (!this.hasAllRequiredDocuments()) {
        await this.dialogService.warning(
            'Please upload all required documents before submitting.',
            'Missing Documents'
        );
        return;
    }

    const confirmed = await this.dialogService.confirm({
        title: 'Submit Shipment',
        message: 'Are you sure you want to submit this shipment for review?',
        confirmLabel: 'Submit',
        type: 'info'
    });

    if (confirmed) {
        await this.shipmentsService.submit(this.shipmentId);
        await this.dialogService.success(
            'Shipment submitted successfully!',
            'Submitted'
        );
        this.router.navigate(['/shipments']);
    }
}
```

## Migration Guide

### Before (Native Alerts)
```typescript
// Native alert
alert('Document uploaded!');

// Native confirm
if (confirm('Delete this?')) {
    this.delete();
}

// Try-catch with alert
try {
    await this.save();
    alert('Saved!');
} catch (e) {
    alert('Error: ' + e.message);
}
```

### After (Dialog Service)
```typescript
// Custom success dialog
await this.dialogService.success('Document uploaded!');

// Custom confirm dialog
if (await this.dialogService.confirm({ message: 'Delete this?' })) {
    this.delete();
}

// Try-catch with dialogs
try {
    await this.save();
    await this.dialogService.success('Saved!');
} catch (e) {
    await this.dialogService.error('Error: ' + e.message);
}
```

## Document Processing Status

For documents being processed by ML, the backend now returns:
- `displayStatus`: User-friendly status ('Pending', 'Processing', 'Completed', 'Archived')
- `isProcessing`: Boolean flag to easily check if document is being processed

### Example Usage in Template
```html
<!-- Show processing indicator -->
<div *ngIf="document.isProcessing" class="processing-indicator">
    <i class="pi pi-spin pi-spinner"></i>
    Processing document...
</div>

<!-- Show status badge -->
<span [class]="'status-badge status-' + document.displayStatus.toLowerCase()">
    {{ document.displayStatus }}
</span>
```

### Example Usage in Component
```typescript
// Check if any documents are still processing
get hasProcessingDocuments(): boolean {
    return this.documents.some(doc => doc.isProcessing);
}

// Disable submit button while processing
get canSubmit(): boolean {
    return !this.hasProcessingDocuments && this.hasAllRequiredDocuments;
}
```

## Styling

The dialogs automatically use PrimeNG's CSS variables for theming. They will match your application's theme colors.

### Status Colors
- Success: Green (`--p-green-500`)
- Error: Red (`--p-red-500`)
- Warning: Orange (`--p-orange-500`)
- Info: Blue (`--p-blue-500`)

### Custom Styling
Add global styles in `styles.css` to customize:

```css
.dialog-container {
    /* Customize dialog backdrop */
}

.alert-dialog,
.confirm-dialog {
    /* Customize dialog appearance */
    max-width: 500px;
}
```

## Best Practices

1. **Always await dialog calls**: Dialogs return promises, so use `await` or `.then()`
2. **Use appropriate types**: Choose the right dialog type for the context
3. **Keep messages concise**: Short, clear messages work best
4. **Provide context**: Use descriptive titles
5. **Handle errors gracefully**: Always show user-friendly error messages
6. **Don't overuse**: Only use for important messages that require user attention

## API Reference

### DialogService Methods

- `alert(options: AlertOptions): Promise<void>`
- `confirm(options: ConfirmOptions): Promise<boolean>`
- `success(message: string, title?: string): Promise<void>`
- `error(message: string, title?: string): Promise<void>`
- `warning(message: string, title?: string): Promise<void>`
- `info(message: string, title?: string): Promise<void>`

### AlertOptions
```typescript
interface AlertOptions {
    title?: string;
    message: string;
    type?: 'success' | 'error' | 'warning' | 'info';
    confirmLabel?: string;
}
```

### ConfirmOptions
```typescript
interface ConfirmOptions {
    title?: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    type?: 'danger' | 'warning' | 'info';
}
```
