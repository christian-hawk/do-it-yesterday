import { AbilityBuilder } from '@casl/ability';
import { AppAbility } from './ability.type';
import { UserBasicInfo } from '@qc/modules/users';

export type CaslPermissionRule = (user: UserBasicInfo, builder: AbilityBuilder<AppAbility>) => void;
