import { MongoAbility, AbilityTuple, Subject, MongoQuery } from '@casl/ability';
import { CaslAction } from '../enums';

export type AppSubjects = Subject;

export type AppAbilityTuple = AbilityTuple<CaslAction, AppSubjects>;
export type AppAbility = MongoAbility<AppAbilityTuple, MongoQuery>;
