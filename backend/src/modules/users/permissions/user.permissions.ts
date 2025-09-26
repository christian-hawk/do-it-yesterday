import { AbilityBuilder } from '@casl/ability';
import { CaslAction } from '@qc/modules/casl/enums';
import { AppAbility } from '@qc/modules/casl/types';

import { UserSubjects } from '../enums';
import { UserRole } from '@qc/shared/enums';
import { UserBasicInfo } from '../interfaces';

export function defineUserAbilities(user: UserBasicInfo, builder: AbilityBuilder<AppAbility>): void {
    const { can } = builder;

    if (user.role === UserRole.SYSTEM_ADMIN) {
        can(CaslAction.Manage, UserSubjects.USERS_LIST);
        can(CaslAction.Manage, UserSubjects.USER_DETAILS);
    } else if (user.role === UserRole.QC_OFFICER) {
        // QC Officers can read the users list to grant/revoke access
        can(CaslAction.Read, UserSubjects.USERS_LIST);
        can(CaslAction.Read, UserSubjects.USER_DETAILS);
    } else {
        //can(CaslAction.Read, UserSubjects.USER_DETAILS, { id: user.id });
    }
}
