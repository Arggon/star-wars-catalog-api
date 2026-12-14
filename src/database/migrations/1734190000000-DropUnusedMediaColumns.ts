import { MigrationInterface, QueryRunner } from 'typeorm';

export class DropUnusedMediaColumns1734190000000 implements MigrationInterface {
  name = 'DropUnusedMediaColumns1734190000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "movies"
        DROP COLUMN IF EXISTS "creators",
        DROP COLUMN IF EXISTS "first_air_date",
        DROP COLUMN IF EXISTS "last_air_date"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "movies"
        ADD COLUMN IF NOT EXISTS "creators" jsonb,
        ADD COLUMN IF NOT EXISTS "first_air_date" varchar(32),
        ADD COLUMN IF NOT EXISTS "last_air_date" varchar(32)
    `);
  }
}
