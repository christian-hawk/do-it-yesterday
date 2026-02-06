import 'reflect-metadata';
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';
import { GlobalWorkerOptions } from 'pdfjs-dist';

// Configure PDF.js worker to load from local assets (copied during build from node_modules)
// Using document.baseURI respects Angular's <base href> tag for correct path resolution
GlobalWorkerOptions.workerSrc = new URL('assets/pdfjs/pdf.worker.min.mjs', document.baseURI).toString();

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
