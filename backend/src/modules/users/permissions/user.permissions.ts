import { AbilityBuilder } from '@casl/ability';
import { CaslAction } from '@qc/modules/casl/enums';
import { AppAbility } from '@qc/modules/casl/types';

import { UserRole, UserSubjects } from '../enums';
import { UserBasicInfo } from '../interfaces';

export function defineUserAbilities(user: UserBasicInfo, builder: AbilityBuilder<AppAbility>): void {
    const { can } = builder;

    if (user.role === UserRole.ADMIN) {
        can(CaslAction.Manage, UserSubjects.UsersList);
        can(CaslAction.Manage, UserSubjects.UserDetails);
    } else {
        //can(CaslAction.Read, UserSubjects.UserDetails, { id: user.id });
    }
}
