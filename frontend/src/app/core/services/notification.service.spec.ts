import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
    let service: NotificationService;
    let messageService: jasmine.SpyObj<MessageService>;

    beforeEach(() => {
        messageService = jasmine.createSpyObj('MessageService', ['add', 'clear']);

        TestBed.configureTestingModule({
            providers: [
                NotificationService,
                { provide: MessageService, useValue: messageService },
            ],
        });

        service = TestBed.inject(NotificationService);
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    describe('showSuccess', () => {
        it('should add success message with summary and detail', () => {
            service.showSuccess('Done', 'Operation completed');
            expect(messageService.add).toHaveBeenCalledWith({
                severity: 'success',
                summary: 'Done',
                detail: 'Operation completed',
                life: 5000,
            });
        });

        it('should add success message without detail', () => {
            service.showSuccess('Done');
            expect(messageService.add).toHaveBeenCalledWith({
                severity: 'success',
                summary: 'Done',
                detail: undefined,
                life: 5000,
            });
        });
    });

    describe('showInfo', () => {
        it('should add info message', () => {
            service.showInfo('Info', 'Some info');
            expect(messageService.add).toHaveBeenCalledWith({
                severity: 'info',
                summary: 'Info',
                detail: 'Some info',
                life: 5000,
            });
        });
    });

    describe('showWarning', () => {
        it('should add warning message with 7s life', () => {
            service.showWarning('Warning', 'Be careful');
            expect(messageService.add).toHaveBeenCalledWith({
                severity: 'warn',
                summary: 'Warning',
                detail: 'Be careful',
                life: 7000,
            });
        });
    });

    describe('showError', () => {
        it('should add error message with 10s life', () => {
            service.showError('Error', 'Something failed');
            expect(messageService.add).toHaveBeenCalledWith({
                severity: 'error',
                summary: 'Error',
                detail: 'Something failed',
                life: 10000,
            });
        });
    });

    describe('clearAll', () => {
        it('should clear all messages', () => {
            service.clearAll();
            expect(messageService.clear).toHaveBeenCalledTimes(1);
        });
    });
});
