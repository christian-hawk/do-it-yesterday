import { Injectable, NotFoundException } from '@nestjs/common';
import { ClientInformationRecordDocumentApprovalEntity } from '../entities';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { CreateDocumentApprovalRequestDto, UpdateDocumentApprovalRequestDto } from '@qc/shared/dto/backend';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class DocumentApprovalService {
    constructor(
        @InjectRepository(ClientInformationRecordDocumentApprovalEntity)
        private readonly documentApprovalRepository: Repository<ClientInformationRecordDocumentApprovalEntity>,
    ) {}

    async create(
        clientRecordId: string,
        createDto: CreateDocumentApprovalRequestDto,
    ): Promise<ClientInformationRecordDocumentApprovalEntity> {
        const approval = this.documentApprovalRepository.create({
            ...createDto,
            clientInformationRecordId: clientRecordId,
            signingTime: createDto.signingTime ? new Date(createDto.signingTime) : undefined,
        });

        return await this.documentApprovalRepository.save(approval);
    }

    async findAllByClientRecord(
        clientRecordId: string,
        page = 1,
        limit = 10,
    ): Promise<PaginatedResult<ClientInformationRecordDocumentApprovalEntity>> {
        const offset = (page - 1) * limit;
        const [items, totalCount] = await this.documentApprovalRepository.findAndCount({
            where: { clientInformationRecordId: clientRecordId },
            order: { createdAt: 'DESC' },
            take: limit,
            skip: offset,
        });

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

    async findOne(id: string): Promise<ClientInformationRecordDocumentApprovalEntity> {
        const approval = await this.documentApprovalRepository.findOne({
            where: { id },
        });

        if (!approval) {
            throw new NotFoundException(`Document approval with ID "${id}" not found`);
        }

        return approval;
    }

    async update(
        id: string,
        updateDto: UpdateDocumentApprovalRequestDto,
    ): Promise<ClientInformationRecordDocumentApprovalEntity> {
        const approval = await this.findOne(id);

        Object.assign(approval, {
            ...updateDto,
            signingTime: updateDto.signingTime ? new Date(updateDto.signingTime) : approval.signingTime,
        });

        return await this.documentApprovalRepository.save(approval);
    }

    async remove(id: string): Promise<void> {
        const approval = await this.findOne(id);
        await this.documentApprovalRepository.remove(approval);
    }
}
