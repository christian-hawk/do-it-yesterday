import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { RouterTestingModule } from '@angular/router/testing';
import { MessageService, ConfirmationService } from 'primeng/api';
import { Store } from '@ngrx/store';
import { of } from 'rxjs';
import { ProductsListComponent } from './products-list.component';
import { ProductService } from '@/app/core/services/product.service';

describe('ProductsListComponent - status display', () => {
    let component: ProductsListComponent;
    let fixture: ComponentFixture<ProductsListComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [
                ProductsListComponent,
                HttpClientTestingModule,
                RouterTestingModule,
            ],
            providers: [
                MessageService,
                ConfirmationService,
                {
                    provide: ProductService,
                    useValue: {
                        getAllProducts: () => of([]),
                        deleteProduct: () => of(undefined),
                    },
                },
                {
                    provide: Store,
                    useValue: {
                        select: () => of(null),
                        dispatch: () => {},
                    },
                },
            ],
            schemas: [CUSTOM_ELEMENTS_SCHEMA],
        }).compileComponents();

        fixture = TestBed.createComponent(ProductsListComponent);
        component = fixture.componentInstance;
    });

    describe('getStatusLabel', () => {
        it('should return Title Case label for ACTIVE', () => {
            expect(component.getStatusLabel('ACTIVE')).toBe('Active');
        });

        it('should return Title Case label for DISCONTINUED', () => {
            expect(component.getStatusLabel('DISCONTINUED')).toBe('Discontinued');
        });

        it('should return Title Case label for ON_HOLD', () => {
            expect(component.getStatusLabel('ON_HOLD')).toBe('On Hold');
        });
    });

    describe('getStatusSeverity', () => {
        it('should return success for ACTIVE', () => {
            expect(component.getStatusSeverity('ACTIVE')).toBe('success');
        });

        it('should return danger for DISCONTINUED', () => {
            expect(component.getStatusSeverity('DISCONTINUED')).toBe('danger');
        });

        it('should return warning for ON_HOLD', () => {
            expect(component.getStatusSeverity('ON_HOLD')).toBe('warning');
        });
    });
});
