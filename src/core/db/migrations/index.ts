import type { Migration } from '../migrator';
import { migration001 } from './001-init';

export const migrations: Migration[] = [migration001];
