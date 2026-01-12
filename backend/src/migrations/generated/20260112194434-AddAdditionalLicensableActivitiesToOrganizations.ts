import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddAdditionalLicensableActivitiesToOrganizations20260112194434 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.addColumn(
            'organizations',
            new TableColumn({
                name: 'additional_licensable_activities',
                type: 'text',
                isNullable: true,
            }),
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropColumn('organizations', 'additional_licensable_activities');
    }
}
