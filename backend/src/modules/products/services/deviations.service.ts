import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { DeviationsRepository } from '../repositories';
import { DeviationsEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';
import { PdfGeneratorService } from '@qc/modules/shipments/services/pdf-generator.service';

export interface DeviationQueryDto extends PaginationQueryDto {
    status?: string;
    source?: string;
    productId?: string;
    dateFrom?: string;
    dateTo?: string;
}

export interface DeviationStatsDto {
    total: number;
    open: number;
    inProgress: number;
    closed: number;
    timeline: Array<{ month: string; opened: number; closed: number }>;
}

@Injectable()
export class DeviationsService {
    private readonly logger = new Logger(DeviationsService.name);

    constructor(
        private readonly deviationsRepository: DeviationsRepository,
        private readonly pdfGeneratorService: PdfGeneratorService,
    ) {}

    async create(data: Partial<DeviationsEntity>): Promise<DeviationsEntity> {
        const deviation = this.deviationsRepository.create(data);
        return await this.deviationsRepository.save(deviation);
    }

    async findAll(query: DeviationQueryDto): Promise<PaginatedResult<DeviationsEntity>> {
        const { page = 1, limit = 10, search, status, source, productId, dateFrom, dateTo } = query;
        const offset = (page - 1) * limit;

        const qb = this.deviationsRepository
            .createQueryBuilder('d')
            .leftJoinAndSelect('d.product', 'product')
            .where('d.deletedAt IS NULL');

        if (search?.trim()) {
            const s = `%${search.trim()}%`;
            qb.andWhere(
                '(d.deviationNumber ILIKE :s OR d.description ILIKE :s OR product.productName ILIKE :s)',
                { s },
            );
        }
        if (status) qb.andWhere('d.status = :status', { status });
        if (source) qb.andWhere('d.source = :source', { source });
        if (productId) qb.andWhere('d.productId = :productId', { productId });
        if (dateFrom) qb.andWhere('d.dateOpened >= :dateFrom', { dateFrom });
        if (dateTo) qb.andWhere('d.dateOpened <= :dateTo', { dateTo });

        qb.orderBy('d.dateOpened', 'DESC', 'NULLS LAST');
        qb.skip(offset).take(limit);

        const [items, totalCount] = await qb.getManyAndCount();

        return {
            items,
            meta: {
                totalCount,
                totalPages: Math.ceil(totalCount / limit),
                currentPage: page,
                limit,
            },
        };
    }

    async getStats(): Promise<DeviationStatsDto> {
        const rows = await this.deviationsRepository
            .createQueryBuilder('d')
            .select('d.status', 'status')
            .addSelect('COUNT(*)', 'count')
            .where('d.deletedAt IS NULL')
            .groupBy('d.status')
            .getRawMany();

        const countByStatus = (s: string) =>
            Number(rows.find((r) => r.status === s)?.count || 0);

        const total = rows.reduce((sum, r) => sum + Number(r.count), 0);

        const timeline = await this.deviationsRepository.query(`
            SELECT
                to_char(date_trunc('month', gs.month), 'YYYY-MM') AS month,
                COALESCE(opened.cnt, 0)::int AS opened,
                COALESCE(closed.cnt, 0)::int AS closed
            FROM generate_series(
                date_trunc('month', NOW() - INTERVAL '5 months'),
                date_trunc('month', NOW()),
                '1 month'
            ) AS gs(month)
            LEFT JOIN (
                SELECT date_trunc('month', date_opened) AS m, COUNT(*) AS cnt
                FROM product_deviations
                WHERE deleted_at IS NULL AND date_opened >= NOW() - INTERVAL '6 months'
                GROUP BY m
            ) opened ON opened.m = gs.month
            LEFT JOIN (
                SELECT date_trunc('month', date_closed) AS m, COUNT(*) AS cnt
                FROM product_deviations
                WHERE deleted_at IS NULL AND date_closed >= NOW() - INTERVAL '6 months'
                GROUP BY m
            ) closed ON closed.m = gs.month
            ORDER BY gs.month
        `);

        return {
            total,
            open: countByStatus('Open'),
            inProgress: countByStatus('In Progress'),
            closed: countByStatus('Closed'),
            timeline,
        };
    }

    async findOne(id: string): Promise<DeviationsEntity> {
        const deviation = await this.deviationsRepository.findOne({
            where: { id },
            relations: ['product'],
        });

        if (!deviation) {
            throw new NotFoundException(`Deviation with ID "${id}" not found`);
        }

        return deviation;
    }

    async findByProductId(productId: string): Promise<DeviationsEntity[]> {
        return await this.deviationsRepository.findAllExtended({
            where: { productId },
            orderBy: { field: 'deviationNumber', direction: 'ASC' },
        });
    }

    async update(id: string, data: Partial<DeviationsEntity>): Promise<DeviationsEntity> {
        const deviation = await this.findOne(id);
        Object.assign(deviation, data);
        return await this.deviationsRepository.save(deviation);
    }

    async remove(id: string): Promise<void> {
        const deviation = await this.findOne(id);
        await this.deviationsRepository.remove(deviation);
    }

    async upsertFromDocument(data: {
        deviationNumber: string;
        productId: string;
        shipmentId: string;
        source: 'Fabricator' | 'TestLab';
        sourceDocumentId: string;
        description?: string;
        impact?: string;
        lotNumber?: string;
        correctiveAction?: string;
        preventiveAction?: string;
        dateOpened?: Date;
    }): Promise<DeviationsEntity> {
        const existing = await this.deviationsRepository.findOne({
            where: { deviationNumber: data.deviationNumber, deletedAt: IsNull() },
        });

        if (existing) {
            Object.assign(existing, {
                ...data,
                id: existing.id,
                status: existing.status,
            });
            return this.deviationsRepository.save(existing);
        }

        return this.deviationsRepository.save(
            this.deviationsRepository.create({ ...data, status: 'Open' }),
        );
    }

    async generatePdf(id: string): Promise<Buffer> {
        const d = await this.findOne(id);
        const html = this.buildDeviationPdfHtml(d);
        return this.pdfGeneratorService.generatePdfFromHtml(html);
    }

    private escapeHtml(value: string): string {
        return value
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    private buildDeviationPdfHtml(d: DeviationsEntity): string {
        const e = (v: string | null | undefined) => this.escapeHtml(v || '') || 'N/A';
        const sourceLabel: Record<string, string> = {
            Fabricator: 'Fabricator Deviation',
            TestLab: 'Test Lab Deviation (OOS)',
            Internal: 'Internal Deviation',
        };
        const statusColor: Record<string, string> = {
            Open: '#dc2626',
            'In Progress': '#f59e0b',
            'Under Review': '#3b82f6',
            Closed: '#16a34a',
            Cancelled: '#6b7280',
        };
        const formatDate = (date: Date | null | undefined) => {
            if (!date) return '—';
            return new Date(date).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
            });
        };

        const field = (label: string, value: string) =>
            `<div class="field-row"><div class="field-label">${label}</div><div class="field-value">${value}</div></div>`;

        return `<!DOCTYPE html>
<html><head><meta charset="UTF-8">
<style>
    body { font-family: Arial, sans-serif; margin: 0; padding: 32px; color: #1f2937; }
    .header { border: 2px solid #000; display: flex; margin-bottom: 24px; }
    .header-logo { width: 30%; padding: 16px; border-right: 2px solid #000; text-align: center; }
    .header-title { width: 70%; padding: 16px; text-align: center; }
    .logo-text { color: #16a34a; font-weight: bold; font-size: 22px; }
    .section { border: 2px solid #000; margin-bottom: 16px; }
    .section-title { background: #f3f4f6; padding: 10px 16px; font-weight: bold; font-size: 13px; border-bottom: 2px solid #000; }
    .field-row { display: flex; border-bottom: 1px solid #e5e7eb; }
    .field-row:last-child { border-bottom: none; }
    .field-label { width: 35%; padding: 8px 16px; font-weight: 600; font-size: 12px; background: #fafafa; }
    .field-value { width: 65%; padding: 8px 16px; font-size: 12px; white-space: pre-wrap; }
    .status-badge { display: inline-block; padding: 2px 10px; border-radius: 4px; font-size: 11px; font-weight: bold; color: white; background: ${statusColor[d.status] || '#6b7280'}; }
</style></head>
<body>
    <div class="header">
        <div class="header-logo"><div class="logo-text">Q&C SERVICES</div></div>
        <div class="header-title">
            <div style="font-weight:bold;font-size:12px;">QUALITY RECORD</div>
            <div style="font-weight:bold;font-size:18px;">Deviation Report</div>
        </div>
    </div>
    <div class="section">
        <div class="section-title">IDENTIFICATION</div>
        ${field('Deviation #', e(d.deviationNumber))}
        ${field('Source', sourceLabel[d.source] || e(d.source))}
        ${field('Status', `<span class="status-badge">${e(d.status)}</span>`)}
    </div>
    <div class="section">
        <div class="section-title">PRODUCT INFORMATION</div>
        ${field('Product', e(d.product?.productName))}
        ${field('Product Code', e((d.product as any)?.clientProductNumber))}
        ${field('Lot Number', e(d.lotNumber))}
    </div>
    <div class="section">
        <div class="section-title">DEVIATION DETAILS</div>
        ${field('Date Opened', formatDate(d.dateOpened))}
        ${field('Date Closed', formatDate(d.dateClosed))}
        ${field('Description', e(d.description))}
        ${field('Impact Assessment', e(d.impact))}
        ${field('Reference Note', e(d.referenceNote))}
    </div>
    <div class="section">
        <div class="section-title">ACTIONS &amp; RESOLUTION</div>
        ${field('Corrective Action', e(d.correctiveAction))}
        ${field('Preventive Action', e(d.preventiveAction))}
        ${field('Resolution', e(d.resolution))}
    </div>
</body></html>`;
    }
}
