import { MigrationInterface, QueryRunner } from 'typeorm';

export class HardenMoviesOwnershipAndReleaseDate1734200000000 implements MigrationInterface {
  name = 'HardenMoviesOwnershipAndReleaseDate1734200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "movies"
        ADD COLUMN IF NOT EXISTS "locally_modified" boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "deleted_at" timestamptz,
        ALTER COLUMN "release_date" TYPE date USING (
          CASE
            WHEN "release_date" ~ '^\\d{4}-\\d{2}-\\d{2}$' THEN "release_date"::date
            ELSE NULL
          END
        )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_movies_deleted_at" ON "movies" ("deleted_at")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_movies_deleted_at"`);
    await queryRunner.query(`
      ALTER TABLE "movies"
        ALTER COLUMN "release_date" TYPE varchar(32) USING (
          CASE
            WHEN "release_date" IS NOT NULL THEN to_char("release_date", 'YYYY-MM-DD')
            ELSE NULL
          END
        ),
        DROP COLUMN IF EXISTS "deleted_at",
        DROP COLUMN IF EXISTS "locally_modified"
    `);
  }
}
