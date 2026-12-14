import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { MediaType } from './media-type.enum';

@Entity({ name: 'movies' })
@Unique('UQ_movies_type_external_id', ['type', 'externalId'])
export class MovieEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    type: 'enum',
    enum: MediaType,
    enumName: 'media_type_enum',
    default: MediaType.MOVIE,
  })
  type!: MediaType;

  @Column({ name: 'external_id', type: 'varchar', length: 64, nullable: true })
  externalId!: string | null;

  @Column({ name: 'swapi_url', type: 'varchar', length: 500, nullable: true })
  swapiUrl!: string | null;

  @Column({ type: 'varchar', length: 255 })
  title!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ name: 'episode_id', type: 'int', nullable: true })
  episodeId!: number | null;

  @Column({ name: 'opening_crawl', type: 'text', nullable: true })
  openingCrawl!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  director!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  producer!: string | null;

  @Column({ name: 'release_date', type: 'date', nullable: true })
  releaseDate!: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  presentation!: string | null;

  @Column({ type: 'jsonb', nullable: true })
  continuity!: string[] | null;

  @Column({ name: 'locally_modified', type: 'boolean', default: false })
  locallyModified!: boolean;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
