export const PG_UNIQUE_VIOLATION = '23505';

interface DriverErrorLike {
  code?: string;
  constraint?: string;
  driverError?: { code?: string; constraint?: string };
}

export function getPostgresErrorCode(error: unknown): string | undefined {
  const candidate = error as DriverErrorLike | null | undefined;
  return candidate?.driverError?.code ?? candidate?.code;
}

export function getPostgresConstraint(error: unknown): string | undefined {
  const candidate = error as DriverErrorLike | null | undefined;
  return candidate?.driverError?.constraint ?? candidate?.constraint;
}

export function isPostgresUniqueViolation(error: unknown): boolean {
  return getPostgresErrorCode(error) === PG_UNIQUE_VIOLATION;
}
