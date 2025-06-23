import { CreateWarehouseDetailsDto } from './create-warehouse-details.dto';

export interface UpdateWarehouseDetailsDto extends Partial<Omit<CreateWarehouseDetailsDto, 'clientInformationRecordId'>> {} 