import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { UserService, UserRepository } from '@qc/modules/users';
import { AdminUpdateUserDto, AssignRoleDto, UserPaginationQueryDto } from './dto';
import { User, UserBasicInfo } from '@qc/modules/users';

import { CaslAbilityFactory } from '@qc/modules/casl/casl-ability.factory';
import { CaslAction } from '@qc/modules/casl';
import { PaginatedResult } from '@qc/modules/common';
import { MfaService } from '@qc/modules/auth';

@Injectable()
export class AdminUsersService {
    constructor(
        private readonly userService: UserService,
        private readonly userRepository: UserRepository,
        private readonly caslAbilityFactory: CaslAbilityFactory,
        private readonly mfaService: MfaService,
    ) {}

    async getUsersWithPagination(paginationQuery: UserPaginationQueryDto): Promise<PaginatedResult<User>> {
        const { page = 1, limit = 10, search, role } = paginationQuery;
        const skip = (page - 1) * limit;

        // Always use query builder for filtering capabilities
        const queryBuilder = this.userRepository.createQueryBuilder('user');

        // Add search conditions if search term is provided
        if (search && search.trim()) {
            const searchTerm = search.trim();
            // Escape SQL wildcards to prevent wildcard injection
            const escapedTerm = searchTerm.replace(/[%_]/g, '\\$&');
            queryBuilder.where('(user.email ILIKE :searchTerm OR CAST(user.role AS text) ILIKE :searchTerm)', {
                searchTerm: `%${escapedTerm}%`,
            });
        }

        // Add role filter if provided
        if (role) {
            if (search && search.trim()) {
                queryBuilder.andWhere('user.role = :role', { role });
            } else {
                queryBuilder.where('user.role = :role', { role });
            }
        }

        // Add soft delete filter
        queryBuilder.andWhere('user.deletedAt IS NULL');

        // Add ordering
        queryBuilder.orderBy('user.createdAt', 'DESC');

        // Add pagination
        queryBuilder.skip(skip).take(limit);

        const [users, totalCount] = await queryBuilder.getManyAndCount();

        return {
            items: users,
            meta: {
                totalPages: Math.ceil(totalCount / limit),
                totalCount,
                currentPage: page,
                limit,
            },
        };
    }

    async getUserDetailsForAdmin(userId: string, currentUser: UserBasicInfo): Promise<User> {
        const ability = this.caslAbilityFactory.createForUser(currentUser);
        const user = await this.userService.findById(userId);

        if (!user) {
            throw new NotFoundException(`User with ID "${userId}" not found`);
        }

        if (!(await ability).can(CaslAction.Read, user)) {
            throw new ForbiddenException('You do not have permission to perform this action on this user.');
        }

        return user;
    }

    async updateUserAsAdmin(userId: string, updateUserDto: AdminUpdateUserDto): Promise<{ message: string }> {
        const user = await this.userService.findById(userId);

        if (!user) {
            throw new NotFoundException(`User with ID "${userId}" not found`);
        }

        await this.userService.updateUser(userId, updateUserDto);

        return {
            message: `User ${user.email} updated successfully`,
        };
    }

    async deleteUserByAdmin(userId: string): Promise<{ message: string }> {
        const user = await this.userService.findById(userId);

        if (!user) {
            throw new NotFoundException(`User with ID "${userId}" not found`);
        }

        await this.userService.deleteUser(userId);

        return {
            message: `User ${user.email} has been deleted`,
        };
    }

    async updateUserDetails(
        userId: string,
        updateUserDto: AdminUpdateUserDto,
        currentUser: UserBasicInfo,
    ): Promise<{ message: string }> {
        const ability = this.caslAbilityFactory.createForUser(currentUser);
        const user = await this.userService.findById(userId);

        if (!user) {
            throw new NotFoundException(`User with ID "${userId}" not found`);
        }

        if (!(await ability).can(CaslAction.Update, user)) {
            throw new ForbiddenException('You do not have permission to update this user.');
        }

        // Only update allowed fields (firstName, lastName, email)
        const updateData: Partial<typeof updateUserDto> = {};
        if (updateUserDto.firstName !== undefined) {
            updateData.firstName = updateUserDto.firstName;
        }
        if (updateUserDto.lastName !== undefined) {
            updateData.lastName = updateUserDto.lastName;
        }
        if (updateUserDto.email !== undefined) {
            updateData.email = updateUserDto.email;
        }

        await this.userService.updateUser(userId, updateData);

        return {
            message: `User ${user.email} has been updated successfully`,
        };
    }

    async assignUserRole(
        userId: string,
        assignRoleDto: AssignRoleDto,
        currentUser: UserBasicInfo,
    ): Promise<{ message: string }> {
        const ability = this.caslAbilityFactory.createForUser(currentUser);
        const user = await this.userService.findById(userId);

        if (!user) {
            throw new NotFoundException(`User with ID "${userId}" not found`);
        }

        if (!(await ability).can(CaslAction.Update, user)) {
            throw new ForbiddenException('You do not have permission to assign roles to this user.');
        }

        // Update the user's role
        user.role = assignRoleDto.role;
        await this.userService.updateUser(userId, { role: assignRoleDto.role });

        return {
            message: `User ${user.email} role has been updated to ${assignRoleDto.role}`,
        };
    }

    async blockUser(userId: string, currentUser: UserBasicInfo): Promise<{ message: string }> {
        const ability = this.caslAbilityFactory.createForUser(currentUser);
        const user = await this.userService.findById(userId);

        if (!user) {
            throw new NotFoundException(`User with ID "${userId}" not found`);
        }

        if (!(await ability).can(CaslAction.Update, user)) {
            throw new ForbiddenException('You do not have permission to block this user.');
        }

        // Update the user's status to blocked
        await this.userService.updateUser(userId, { status: 'Blocked' as any });

        return {
            message: `User ${user.email} has been blocked`,
        };
    }

    async unblockUser(userId: string, currentUser: UserBasicInfo): Promise<{ message: string }> {
        const ability = this.caslAbilityFactory.createForUser(currentUser);
        const user = await this.userService.findById(userId);

        if (!user) {
            throw new NotFoundException(`User with ID "${userId}" not found`);
        }

        if (!(await ability).can(CaslAction.Update, user)) {
            throw new ForbiddenException('You do not have permission to unblock this user.');
        }

        // Update the user's status to active
        await this.userService.updateUser(userId, { status: 'Active' as any });

        return {
            message: `User ${user.email} has been unblocked`,
        };
    }

    async resetUserMfa(userId: string, currentUser: UserBasicInfo): Promise<{ message: string; deletedCount: number }> {
        const ability = this.caslAbilityFactory.createForUser(currentUser);
        const user = await this.userService.findById(userId);

        if (!user) {
            throw new NotFoundException(`User with ID "${userId}" not found`);
        }

        if (!(await ability).can(CaslAction.Update, user)) {
            throw new ForbiddenException('You do not have permission to reset MFA for this user.');
        }

        // Reset all MFA methods for the user
        const result = await this.mfaService.resetAllMfaMethodsForUser(userId);

        return {
            message: `MFA has been reset for user ${user.email}. User will need to set up MFA again on next login.`,
            deletedCount: result.deletedCount,
        };
    }
}
