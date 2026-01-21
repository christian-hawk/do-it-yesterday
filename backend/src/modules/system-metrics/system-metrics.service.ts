import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Between, LessThan } from 'typeorm';
import { ShipmentDocumentEntity } from '../shipments/entities/shipment-document.entity';
import { ShipmentEntity } from '../shipments/entities/shipment.entity';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ProductEntity } from '../products/entities/product.entity';
import { OrganizationEntity } from '../organizations/entities/organization.entity';

export interface EndpointHealth {
    status: 'healthy' | 'degraded' | 'critical';
    responseTimeMs: number;
}

export interface SystemHealth {
    database: EndpointHealth;
    shipmentsApi: EndpointHealth;
    productsApi: EndpointHealth;
    organizationsApi: EndpointHealth;
    reportsApi: EndpointHealth;
    auditLogsApi: EndpointHealth;
    documentsApi: EndpointHealth;
}

export interface ActivityData {
    labels: string[];
    datasets: Array<{
        label: string;
        data: number[];
    }>;
}

@Injectable()
export class SystemMetricsService {
    constructor(
        @InjectRepository(ShipmentDocumentEntity)
        private shipmentDocumentsRepo: Repository<ShipmentDocumentEntity>,
        @InjectRepository(ShipmentEntity)
        private shipmentsRepo: Repository<ShipmentEntity>,
        @InjectRepository(AuditLogEntity)
        private auditLogsRepo: Repository<AuditLogEntity>,
        @InjectRepository(ProductEntity)
        private productsRepo: Repository<ProductEntity>,
        @InjectRepository(OrganizationEntity)
        private organizationsRepo: Repository<OrganizationEntity>,
        private dataSource: DataSource,
    ) {}

    /**
     * Get comprehensive system health metrics - API endpoints health
     */
    async getSystemHealth(): Promise<SystemHealth> {
        const getStatus = (responseTime: number): 'healthy' | 'degraded' | 'critical' => {
            return responseTime < 100 ? 'healthy' : responseTime < 500 ? 'degraded' : 'critical';
        };

        // 1. Database health check
        const dbStart = Date.now();
        try {
            await this.dataSource.query('SELECT 1');
        } catch (error) {
            return this.getCriticalHealthState(error);
        }
        const dbResponseTime = Date.now() - dbStart;

        // 2. Shipments API health check
        const shipmentsStart = Date.now();
        try {
            await this.shipmentsRepo.find({ take: 1 });
        } catch (error) {
            return this.getCriticalHealthState(error);
        }
        const shipmentsResponseTime = Date.now() - shipmentsStart;

        // 3. Products API health check
        const productsStart = Date.now();
        try {
            await this.productsRepo.find({ take: 1 });
        } catch (error) {
            return this.getCriticalHealthState(error);
        }
        const productsResponseTime = Date.now() - productsStart;

        // 4. Organizations API health check
        const organizationsStart = Date.now();
        try {
            await this.organizationsRepo.find({ take: 1 });
        } catch (error) {
            return this.getCriticalHealthState(error);
        }
        const organizationsResponseTime = Date.now() - organizationsStart;

        // 5. Reports API health check (via shipments - reports aggregate shipment data)
        const reportsStart = Date.now();
        try {
            await this.shipmentsRepo.count();
        } catch (error) {
            return this.getCriticalHealthState(error);
        }
        const reportsResponseTime = Date.now() - reportsStart;

        // 6. Audit Logs API health check
        const auditLogsStart = Date.now();
        try {
            await this.auditLogsRepo.find({ take: 1 });
        } catch (error) {
            return this.getCriticalHealthState(error);
        }
        const auditLogsResponseTime = Date.now() - auditLogsStart;

        // 7. Documents API health check
        const documentsStart = Date.now();
        try {
            await this.shipmentDocumentsRepo.find({ take: 1 });
        } catch (error) {
            return this.getCriticalHealthState(error);
        }
        const documentsResponseTime = Date.now() - documentsStart;

        return {
            database: {
                status: dbResponseTime < 50 ? 'healthy' : dbResponseTime < 200 ? 'degraded' : 'critical',
                responseTimeMs: dbResponseTime,
            },
            shipmentsApi: {
                status: getStatus(shipmentsResponseTime),
                responseTimeMs: shipmentsResponseTime,
            },
            productsApi: {
                status: getStatus(productsResponseTime),
                responseTimeMs: productsResponseTime,
            },
            organizationsApi: {
                status: getStatus(organizationsResponseTime),
                responseTimeMs: organizationsResponseTime,
            },
            reportsApi: {
                status: getStatus(reportsResponseTime),
                responseTimeMs: reportsResponseTime,
            },
            auditLogsApi: {
                status: getStatus(auditLogsResponseTime),
                responseTimeMs: auditLogsResponseTime,
            },
            documentsApi: {
                status: getStatus(documentsResponseTime),
                responseTimeMs: documentsResponseTime,
            },
        };
    }

    /**
     * Get system activity data for charts (last 7 days)
     */
    async getSystemActivity(): Promise<ActivityData> {
        const days = 7;
        const labels: string[] = [];
        const shipmentCounts: number[] = [];
        const auditEventCounts: number[] = [];

        // Generate labels for last 7 days
        for (let i = days - 1; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            date.setHours(0, 0, 0, 0);
            const nextDate = new Date(date);
            nextDate.setDate(nextDate.getDate() + 1);

            labels.push(date.toLocaleDateString('en-US', { weekday: 'short' }));

            // Count shipments created on this day
            const shipmentCount = await this.shipmentsRepo.count({
                where: {
                    createdAt: Between(date, nextDate),
                } as any,
            });
            shipmentCounts.push(shipmentCount);

            // Count audit events on this day
            const auditCount = await this.auditLogsRepo.count({
                where: {
                    createdAt: Between(date, nextDate),
                } as any,
            });
            auditEventCounts.push(auditCount);
        }

        return {
            labels,
            datasets: [
                {
                    label: 'Shipments',
                    data: shipmentCounts,
                },
                {
                    label: 'Audit Events',
                    data: auditEventCounts,
                },
            ],
        };
    }

    /**
     * Get resource distribution data for pie/doughnut chart
     */
    async getResourceDistribution() {
        const [products, organizations, shipments] = await Promise.all([
            this.productsRepo.count(),
            this.organizationsRepo.count(),
            this.shipmentsRepo.count(),
        ]);

        return {
            labels: ['Products', 'Organizations', 'Shipments'],
            datasets: [
                {
                    data: [products, organizations, shipments],
                },
            ],
        };
    }

    /**
     * Return critical health state when database is down
     */
    private getCriticalHealthState(error: any): SystemHealth {
        const criticalEndpoint: EndpointHealth = { status: 'critical', responseTimeMs: 0 };
        return {
            database: criticalEndpoint,
            shipmentsApi: criticalEndpoint,
            productsApi: criticalEndpoint,
            organizationsApi: criticalEndpoint,
            reportsApi: criticalEndpoint,
            auditLogsApi: criticalEndpoint,
            documentsApi: criticalEndpoint,
        };
    }
}
