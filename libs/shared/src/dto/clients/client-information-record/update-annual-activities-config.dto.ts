import { CreateAnnualActivitiesConfigDto } from './create-annual-activities-config.dto';

export interface UpdateAnnualActivitiesConfigDto extends Partial<Omit<CreateAnnualActivitiesConfigDto, 'clientInformationRecordId'>> {} 