import 'reflect-metadata';
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

// Configure PDF.js worker to load from local assets (copied during build from node_modules)
// ng2-pdf-viewer checks window.pdfWorkerSrc before falling back to CDN, so we set it here
// Using document.baseURI respects Angular's <base href> tag for correct path resolution
(window as any).pdfWorkerSrc = new URL('assets/pdfjs/pdf.worker.min.mjs', document.baseURI).toString();

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
