import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { GlobalErrorHandler } from './global-error-handler.service';
import { LoggingService } from './logging.service';
import { NotificationService } from './notification.service';

describe('GlobalErrorHandler', () => {
    let handler: GlobalErrorHandler;
    let loggingService: jasmine.SpyObj<LoggingService>;
    let notificationService: jasmine.SpyObj<NotificationService>;
    let router: jasmine.SpyObj<Router>;

    beforeEach(() => {
        loggingService = jasmine.createSpyObj('LoggingService', ['logError']);
        notificationService = jasmine.createSpyObj('NotificationService', ['showError']);
        router = jasmine.createSpyObj('Router', ['navigate']);

        TestBed.configureTestingModule({
            providers: [
                GlobalErrorHandler,
                { provide: LoggingService, useValue: loggingService },
                { provide: NotificationService, useValue: notificationService },
                { provide: Router, useValue: router },
            ],
        });

        handler = TestBed.inject(GlobalErrorHandler);
    });

    it('should be created', () => {
        expect(handler).toBeTruthy();
    });

    it('should always log the error', () => {
        const error = new Error('test');
        handler.handleError(error);
        expect(loggingService.logError).toHaveBeenCalledWith(error);
    });

    describe('HTTP errors', () => {
        it('should show network error for status 0', () => {
            const error = new HttpErrorResponse({ status: 0 });
            handler.handleError(error);
            expect(notificationService.showError).toHaveBeenCalledWith(
                'Network Error',
                jasmine.stringContaining('internet connection'),
            );
        });

        it('should show invalid request for status 400', () => {
            const error = new HttpErrorResponse({ status: 400 });
            handler.handleError(error);
            expect(notificationService.showError).toHaveBeenCalledWith(
                'Invalid Request',
                jasmine.any(String),
            );
        });

        it('should not show notification for status 401', () => {
            const error = new HttpErrorResponse({ status: 401 });
            handler.handleError(error);
            expect(notificationService.showError).not.toHaveBeenCalled();
        });

        it('should show access denied for status 403', () => {
            const error = new HttpErrorResponse({ status: 403 });
            handler.handleError(error);
            expect(notificationService.showError).toHaveBeenCalledWith(
                'Access Denied',
                jasmine.stringContaining('permission'),
            );
        });

        it('should show not found for status 404', () => {
            const error = new HttpErrorResponse({ status: 404 });
            handler.handleError(error);
            expect(notificationService.showError).toHaveBeenCalledWith(
                'Not Found',
                jasmine.any(String),
            );
        });

        it('should show server error for status 500', () => {
            const error = new HttpErrorResponse({ status: 500 });
            handler.handleError(error);
            expect(notificationService.showError).toHaveBeenCalledWith(
                'Server Error',
                jasmine.stringContaining('servers'),
            );
        });

        it('should show server error for status 502', () => {
            const error = new HttpErrorResponse({ status: 502 });
            handler.handleError(error);
            expect(notificationService.showError).toHaveBeenCalledWith(
                'Server Error',
                jasmine.any(String),
            );
        });

        it('should show server error for status 503', () => {
            const error = new HttpErrorResponse({ status: 503 });
            handler.handleError(error);
            expect(notificationService.showError).toHaveBeenCalledWith(
                'Server Error',
                jasmine.any(String),
            );
        });

        it('should show server error for status 504', () => {
            const error = new HttpErrorResponse({ status: 504 });
            handler.handleError(error);
            expect(notificationService.showError).toHaveBeenCalledWith(
                'Server Error',
                jasmine.any(String),
            );
        });

        it('should show generic error for unknown status codes', () => {
            const error = new HttpErrorResponse({ status: 418 });
            handler.handleError(error);
            expect(notificationService.showError).toHaveBeenCalledWith(
                'Error',
                jasmine.stringContaining('unexpected'),
            );
        });
    });

    describe('generic errors', () => {
        it('should show application error for Error instances', () => {
            handler.handleError(new Error('Something broke'));
            expect(notificationService.showError).toHaveBeenCalledWith(
                'Application Error',
                jasmine.stringContaining('unexpected error'),
            );
        });

        it('should show application error for string errors', () => {
            handler.handleError('string error');
            expect(notificationService.showError).toHaveBeenCalledWith(
                'Application Error',
                jasmine.any(String),
            );
        });
    });
});
