import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { LoggingService } from './logging.service';

describe('LoggingService', () => {
    let service: LoggingService;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [LoggingService],
        });
        service = TestBed.inject(LoggingService);
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    describe('logError', () => {
        it('should log HttpErrorResponse with structured details', () => {
            spyOn(console, 'error');
            const httpError = new HttpErrorResponse({
                status: 404,
                statusText: 'Not Found',
                url: '/api/test',
                error: 'Not found',
            });

            service.logError(httpError);

            expect(console.error).toHaveBeenCalledTimes(1);
            const args = (console.error as jasmine.Spy).calls.first().args;
            expect(args[0]).toMatch(/^\[.*\] HTTP Error:$/);
            expect(args[1].status).toBe(404);
            expect(args[1].statusText).toBe('Not Found');
            expect(args[1].url).toBe('/api/test');
        });

        it('should log Error with name, message, and stack', () => {
            spyOn(console, 'error');
            const error = new Error('Test error');

            service.logError(error);

            expect(console.error).toHaveBeenCalledTimes(1);
            const args = (console.error as jasmine.Spy).calls.first().args;
            expect(args[0]).toMatch(/^\[.*\] Error:$/);
            expect(args[1].name).toBe('Error');
            expect(args[1].message).toBe('Test error');
            expect(args[1].stack).toBeDefined();
        });

        it('should log unknown errors directly', () => {
            spyOn(console, 'error');
            service.logError('string error');

            expect(console.error).toHaveBeenCalledTimes(1);
            const args = (console.error as jasmine.Spy).calls.first().args;
            expect(args[0]).toMatch(/^\[.*\] Unknown Error:$/);
            expect(args[1]).toBe('string error');
        });

        it('should include ISO timestamp in all log messages', () => {
            spyOn(console, 'error');
            service.logError(new Error('test'));

            const logPrefix = (console.error as jasmine.Spy).calls.first().args[0];
            // Extract timestamp from format [2024-01-01T00:00:00.000Z] Error:
            const isoPattern = /^\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.\d{3}Z\]/;
            expect(logPrefix).toMatch(isoPattern);
        });
    });

    describe('logInfo', () => {
        it('should log info message with timestamp', () => {
            spyOn(console, 'info');
            service.logInfo('Test message', { key: 'value' });

            expect(console.info).toHaveBeenCalledTimes(1);
            const args = (console.info as jasmine.Spy).calls.first().args;
            expect(args[0]).toMatch(/^\[.*\] Test message$/);
            expect(args[1]).toEqual({ key: 'value' });
        });

        it('should handle undefined data', () => {
            spyOn(console, 'info');
            service.logInfo('No data');

            expect(console.info).toHaveBeenCalledTimes(1);
        });
    });

    describe('logWarning', () => {
        it('should log warning message with timestamp', () => {
            spyOn(console, 'warn');
            service.logWarning('Warn message', { key: 'value' });

            expect(console.warn).toHaveBeenCalledTimes(1);
            const args = (console.warn as jasmine.Spy).calls.first().args;
            expect(args[0]).toMatch(/^\[.*\] Warn message$/);
        });
    });
});
