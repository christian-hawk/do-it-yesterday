import 'reflect-metadata';
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';
import { GlobalWorkerOptions } from 'pdfjs-dist';
import { GlobalWorkerOptions as LegacyGlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';

// Configure PDF.js worker to load from local assets (copied during build from node_modules)
// Using document.baseURI respects Angular's <base href> tag for correct path resolution
const pdfWorkerSrc = new URL('assets/pdfjs/pdf.worker.min.mjs', document.baseURI).toString();
GlobalWorkerOptions.workerSrc = pdfWorkerSrc;
LegacyGlobalWorkerOptions.workerSrc = pdfWorkerSrc;

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
