import 'reflect-metadata';
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';
import { GlobalWorkerOptions } from 'pdfjs-dist';

// Configure PDF.js worker to load directly without blob URLs
// This avoids CSP issues with blob: in worker-src
const workerUrl = new URL('assets/pdfjs/pdf.worker.min.mjs', window.location.href).href;
GlobalWorkerOptions.workerSrc = workerUrl;

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
