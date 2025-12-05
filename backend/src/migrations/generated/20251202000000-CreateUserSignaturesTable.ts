import { MigrationInterface, QueryRunner, Table, TableIndex, TableForeignKey } from 'typeorm';

export class CreateUserSignaturesTable20251202000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.createTable(
            new Table({
                name: 'user_signatures',
                columns: [
                    {
                        name: 'id',
                        type: 'uuid',
                        isPrimary: true,
                        generationStrategy: 'uuid',
                        default: 'uuid_generate_v4()',
                    },
                    {
                        name: 'user_id',
                        type: 'uuid',
                        isNullable: false,
                    },
                    {
                        name: 'version',
                        type: 'integer',
                        isNullable: false,
                    },
                    {
                        name: 'storage_uri',
                        type: 'varchar',
                        length: '500',
                        isNullable: false,
                    },
                    {
                        name: 'original_filename',
                        type: 'varchar',
                        length: '255',
                        isNullable: false,
                    },
                    {
                        name: 'mime_type',
                        type: 'varchar',
                        length: '100',
                        isNullable: false,
                    },
                    {
                        name: 'file_size',
                        type: 'integer',
                        isNullable: false,
                    },
                    {
                        name: 'is_active',
                        type: 'boolean',
                        default: false,
                        isNullable: false,
                    },
                    {
                        name: 'created_at',
                        type: 'timestamp',
                        default: 'CURRENT_TIMESTAMP',
                        isNullable: false,
                    },
                    {
                        name: 'updated_at',
                        type: 'timestamp',
                        default: 'CURRENT_TIMESTAMP',
                        onUpdate: 'CURRENT_TIMESTAMP',
                        isNullable: false,
                    },
                ],
            }),
            true,
        );

        // Create index on user_id
        await queryRunner.createIndex(
            'user_signatures',
            new TableIndex({
                name: 'IDX_user_signatures_user_id',
                columnNames: ['user_id'],
            }),
        );

        // Create unique index on user_id and version
        await queryRunner.createIndex(
            'user_signatures',
            new TableIndex({
                name: 'IDX_user_signatures_user_id_version',
                columnNames: ['user_id', 'version'],
                isUnique: true,
            }),
        );

        // Create foreign key to users table
        await queryRunner.createForeignKey(
            'user_signatures',
            new TableForeignKey({
                name: 'FK_user_signatures_user_id',
                columnNames: ['user_id'],
                referencedTableName: 'users',
                referencedColumnNames: ['id'],
                onDelete: 'CASCADE',
            }),
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop foreign key
        await queryRunner.dropForeignKey('user_signatures', 'FK_user_signatures_user_id');

        // Drop indexes
        await queryRunner.dropIndex('user_signatures', 'IDX_user_signatures_user_id_version');
        await queryRunner.dropIndex('user_signatures', 'IDX_user_signatures_user_id');

        // Drop table
        await queryRunner.dropTable('user_signatures');
    }
}
