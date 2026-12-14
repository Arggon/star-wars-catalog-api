import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1734180000000 implements MigrationInterface {
  name = 'InitialSchema1734180000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "user_role_enum" AS ENUM ('USER', 'ADMIN');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "media_type_enum" AS ENUM ('movie', 'series');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "users" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "email" varchar(255) NOT NULL,
        "name" varchar(120) NOT NULL,
        "password_hash" varchar(255) NOT NULL,
        "role" "user_role_enum" NOT NULL DEFAULT 'USER',
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_users_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_email" UNIQUE ("email")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "movies" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "type" "media_type_enum" NOT NULL DEFAULT 'movie',
        "external_id" varchar(64),
        "swapi_url" varchar(500),
        "title" varchar(255) NOT NULL,
        "description" text,
        "episode_id" int,
        "opening_crawl" text,
        "director" varchar(255),
        "producer" varchar(255),
        "release_date" varchar(32),
        "creators" jsonb,
        "presentation" varchar(64),
        "first_air_date" varchar(32),
        "last_air_date" varchar(32),
        "continuity" jsonb,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_movies_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_movies_type_external_id" UNIQUE ("type", "external_id")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_movies_type" ON "movies" ("type")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_movies_type"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "movies"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "media_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "user_role_enum"`);
  }
}
