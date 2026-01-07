export enum ServicesProvidedType {
    QCO_SERVICES = 'QCO_SERVICES',
    QA_REGULATORY_SUPPORT = 'QA_REGULATORY_SUPPORT',
    FULL_REGULATORY_COMPLIANCE = 'FULL_REGULATORY_COMPLIANCE',
    CUSTOM_SERVICES = 'CUSTOM_SERVICES',
    IMPORTING_QUALITY_SERVICES = 'IMPORTING_QUALITY_SERVICES',
}

export const ServicesProvidedLabels = {
    [ServicesProvidedType.QCO_SERVICES]: 'Quality Control Officer (QCO) services',
    [ServicesProvidedType.QA_REGULATORY_SUPPORT]: 'Quality Assurance and Regulatory Affairs support',
    [ServicesProvidedType.FULL_REGULATORY_COMPLIANCE]: 'Full regulatory compliance and quality oversight',
    [ServicesProvidedType.CUSTOM_SERVICES]: 'Custom services',
    [ServicesProvidedType.IMPORTING_QUALITY_SERVICES]: 'Importing Quality Services',
};
