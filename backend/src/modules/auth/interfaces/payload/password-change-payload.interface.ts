export interface PasswordChangePayload {
    userId: string;
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
}
