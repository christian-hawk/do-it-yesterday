import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { SopRepository } from '../repositories';
import { SopEntity } from '../entities';

export interface CreateSopRequestDto {
    zenqmsId?: string;
    sopNumber: string;
    sopTitle?: string;
    sopRevision?: string;
    revisionDate?: string;
    nextReviewDate?: string;
    documentUrl?: string;
    managedBy?: string;
    context?: string;
    lastSyncedAt?: string;
    syncStatus?: string;
    warehouseDetailId?: string;
}

export interface UpdateSopRequestDto {
    zenqmsId?: string;
    sopNumber?: string;
    sopTitle?: string;
    sopRevision?: string;
    revisionDate?: string;
    nextReviewDate?: string;
    documentUrl?: string;
    managedBy?: string;
    context?: string;
    lastSyncedAt?: string;
    syncStatus?: string;
    warehouseDetailId?: string;
}

@Injectable()
export class SopService {
    constructor(private readonly sopRepository: SopRepository) {}

    async create(createSopDto: CreateSopRequestDto): Promise<SopEntity> {
        const existingSop = await this.sopRepository.findBySopNumber(createSopDto.sopNumber);
        if (existingSop) {
            throw new ConflictException(`SOP with number ${createSopDto.sopNumber} already exists`);
        }

        if (createSopDto.zenqmsId) {
            const existingZenqmsSop = await this.sopRepository.findByZenqmsId(createSopDto.zenqmsId);
            if (existingZenqmsSop) {
                throw new ConflictException(`SOP with ZenQMS ID ${createSopDto.zenqmsId} already exists`);
            }
        }

        const sop = this.sopRepository.create({
            ...createSopDto,
            revisionDate: createSopDto.revisionDate ? new Date(createSopDto.revisionDate) : undefined,
            nextReviewDate: createSopDto.nextReviewDate ? new Date(createSopDto.nextReviewDate) : undefined,
            lastSyncedAt: createSopDto.lastSyncedAt ? new Date(createSopDto.lastSyncedAt) : undefined,
        });

        return this.sopRepository.save(sop);
    }

    async findAll(): Promise<SopEntity[]> {
        return this.sopRepository.find({
            order: { sopNumber: 'ASC' },
        });
    }

    async findOne(id: string): Promise<SopEntity> {
        const sop = await this.sopRepository.findOne({
            where: { id },
        });

        if (!sop) {
            throw new NotFoundException(`SOP with ID ${id} not found`);
        }

        return sop;
    }

    async findByWarehouseDetailId(warehouseDetailId: string): Promise<SopEntity[]> {
        return this.sopRepository.findByWarehouseDetailId(warehouseDetailId);
    }

    async update(id: string, updateSopDto: UpdateSopRequestDto): Promise<SopEntity> {
        const sop = await this.findOne(id);

        if (updateSopDto.sopNumber && updateSopDto.sopNumber !== sop.sopNumber) {
            const existingSop = await this.sopRepository.findBySopNumber(updateSopDto.sopNumber);
            if (existingSop && existingSop.id !== id) {
                throw new ConflictException(`SOP with number ${updateSopDto.sopNumber} already exists`);
            }
        }

        if (updateSopDto.zenqmsId && updateSopDto.zenqmsId !== sop.zenqmsId) {
            const existingZenqmsSop = await this.sopRepository.findByZenqmsId(updateSopDto.zenqmsId);
            if (existingZenqmsSop && existingZenqmsSop.id !== id) {
                throw new ConflictException(`SOP with ZenQMS ID ${updateSopDto.zenqmsId} already exists`);
            }
        }

        Object.assign(sop, {
            ...updateSopDto,
            revisionDate: updateSopDto.revisionDate ? new Date(updateSopDto.revisionDate) : sop.revisionDate,
            nextReviewDate: updateSopDto.nextReviewDate ? new Date(updateSopDto.nextReviewDate) : sop.nextReviewDate,
            lastSyncedAt: updateSopDto.lastSyncedAt ? new Date(updateSopDto.lastSyncedAt) : sop.lastSyncedAt,
        });

        return this.sopRepository.save(sop);
    }

    async remove(id: string): Promise<void> {
        const sop = await this.findOne(id);
        await this.sopRepository.softDelete(id);
    }
}
