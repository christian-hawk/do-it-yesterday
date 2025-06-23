export * from './client-information-records.service';
export * from './warehouse-details.service';
export * from './complaints-process-config.service';
export * from './shipping-process-config.service';
export * from './pv-process-config.service';
export * from './disposition-process-config.service';
export * from './recall-process-config.service';
export * from './returns-process-config.service';
export * from './destruction-process-config.service';
export * from './temp-excursion-post-release-config.service';
export * from './hc-lot-release-config.service';
export * from './medical-device-release-config.service';
export * from './mandatory-problem-reporting-config.service';
export * from './annual-activities-config.service';
export * from './warehouse-product-management.service';

// Re-export with old name for backwards compatibility during transition
export { ClientInformationRecordService as ClientInformationRecordsService } from './client-information-records.service'; 