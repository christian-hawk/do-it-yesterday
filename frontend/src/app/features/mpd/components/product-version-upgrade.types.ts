export interface ProductVersionUpgradeDialogData {
    productName: string;
    currentVersion: string;
    versionMajor: number;
    versionMinor: number;
}

export interface ProductVersionUpgradeDialogResult {
    cancelled: boolean;
    upgradeMajor?: boolean;
    targetVersion?: { major: number; minor: number };
    comment?: string;
}
