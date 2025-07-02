export * from './contacts.service';
export * from './entity-contact.service';

// Re-export with old name for backwards compatibility during transition
export { ContactService as ContactsService } from './contacts.service';
