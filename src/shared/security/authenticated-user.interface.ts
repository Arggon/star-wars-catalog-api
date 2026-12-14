import { Role } from './roles.enum';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  role: Role;
}
