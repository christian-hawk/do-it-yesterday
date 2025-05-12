import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { UserService } from '@qc/modules/users';
import { AdminUpdateUserDto } from './dto/admin-update-user.dto';
import { PaginationQueryDto } from '@qc/modules/common/dto/pagination-query.dto';
import { User, UserBasicInfo } from '@qc/modules/users';

import { CaslAbilityFactory } from '@qc/modules/casl/casl-ability.factory';
import { CaslAction } from '@qc/modules/casl';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class AdminUsersService {
    constructor(
        private readonly userService: UserService,
        private readonly caslAbilityFactory: CaslAbilityFactory,
    ) {}

    async getUsersWithPagination(paginationQuery: PaginationQueryDto): Promise<PaginatedResult<User>> {
        const { page = 1, limit = 10 } = paginationQuery;
        const skip = (page - 1) * limit;

        const [users, totalCount] = await this.userService.findAllWithPagination(skip, limit);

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

        if (!ability.can(CaslAction.Read, user)) {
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
}
