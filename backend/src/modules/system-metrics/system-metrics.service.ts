import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Between, LessThan } from 'typeorm';
import { ShipmentDocumentEntity } from '../shipments/entities/shipment-document.entity';
import { ShipmentEntity } from '../shipments/entities/shipment.entity';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ProductEntity } from '../products/entities/product.entity';
import { OrganizationEntity } from '../organizations/entities/organization.entity';

export interface SystemHealth {
    database: {
        status: 'healthy' | 'degraded' | 'critical';
        responseTime: number;
        percentage: number;
    };
    api: {
        status: 'healthy' | 'degraded' | 'critical';
        responseTime: number;
        percentage: number;
    };
    documentProcessing: {
        status: 'healthy' | 'degraded' | 'critical';
        activeJobs: number;
        failedJobs: number;
        percentage: number;
    };
    storage: {
        used: number;
        total: number;
        percentage: number;
        unit: string;
    };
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
     * Get comprehensive system health metrics
     */
    async getSystemHealth(): Promise<SystemHealth> {
        const startTime = Date.now();

        // Test database health with a simple query
        const dbStartTime = Date.now();
        try {
            await this.dataSource.query('SELECT 1');
        } catch (error) {
            return this.getCriticalHealthState(error);
        }
        const dbResponseTime = Date.now() - dbStartTime;

        // Get document processing metrics
        const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const [activeJobs, failedJobs] = await Promise.all([
            this.shipmentDocumentsRepo.count({
                where: {
                    parseStatus: 'Parsing',
                },
            }),
            this.shipmentDocumentsRepo.count({
                where: {
                    parseStatus: 'Failed',
                },
            }),
        ]);

        const totalJobs = activeJobs + failedJobs;
        const processingPercentage = totalJobs > 0
            ? Math.round(((totalJobs - failedJobs) / totalJobs) * 100)
            : 100;

        // Calculate API response time (time taken for this method so far)
        const apiResponseTime = Date.now() - startTime;

        // Storage metrics (simplified - would need AWS SDK for real S3 usage)
        // For now, return estimated based on document count
        const documentCount = await this.shipmentDocumentsRepo.count();
        const estimatedStorageGB = documentCount * 0.5; // Assume ~500KB per document
        const totalStorageGB = 1000; // Assume 1TB total
        const storagePercentage = Math.round((estimatedStorageGB / totalStorageGB) * 100);

        // Determine statuses based on metrics
        const dbStatus = dbResponseTime < 50 ? 'healthy' : dbResponseTime < 200 ? 'degraded' : 'critical';
        const apiStatus = apiResponseTime < 100 ? 'healthy' : apiResponseTime < 500 ? 'degraded' : 'critical';
        const processingStatus = processingPercentage >= 90 ? 'healthy' : processingPercentage >= 70 ? 'degraded' : 'critical';

        return {
            database: {
                status: dbStatus,
                responseTime: dbResponseTime,
                percentage: dbStatus === 'healthy' ? 100 : dbStatus === 'degraded' ? 85 : 50,
            },
            api: {
                status: apiStatus,
                responseTime: apiResponseTime,
                percentage: apiStatus === 'healthy' ? 100 : apiStatus === 'degraded' ? 85 : 50,
            },
            documentProcessing: {
                status: processingStatus,
                activeJobs,
                failedJobs,
                percentage: processingPercentage,
            },
            storage: {
                used: Math.round(estimatedStorageGB),
                total: totalStorageGB,
                percentage: storagePercentage,
                unit: 'GB',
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
        return {
            database: {
                status: 'critical',
                responseTime: 0,
                percentage: 0,
            },
            api: {
                status: 'critical',
                responseTime: 0,
                percentage: 0,
            },
            documentProcessing: {
                status: 'critical',
                activeJobs: 0,
                failedJobs: 0,
                percentage: 0,
            },
            storage: {
                used: 0,
                total: 0,
                percentage: 0,
                unit: 'GB',
            },
        };
    }
}
