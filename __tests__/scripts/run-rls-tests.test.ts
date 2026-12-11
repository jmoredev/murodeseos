import { describe, expect, it } from 'vitest';
import { dbContainerName, rlsTestFiles } from '../../scripts/run-rls-tests';

describe('run-rls-tests', () => {
  it('derives the database container from project_id in supabase/config.toml', () => {
    const config = '# A comment\nproject_id = "murodeseos"\n\n[api]\n# project_id = "other"\n';
    expect(dbContainerName(config)).toBe('supabase_db_murodeseos');
  });

  it('fails clearly when supabase/config.toml has no project_id', () => {
    expect(() => dbContainerName('[api]\nport = 54321\n')).toThrow(
      'supabase/config.toml no tiene project_id',
    );
  });

  it('runs only the .sql files, in name order', () => {
    expect(rlsTestFiles(['t7d_b.sql', 'README.md', 't7c_a.sql', 'notes.txt'])).toEqual([
      't7c_a.sql',
      't7d_b.sql',
    ]);
  });

  it('refuses an empty folder instead of passing without running anything', () => {
    expect(() => rlsTestFiles(['README.md'])).toThrow('No hay pruebas .sql en supabase/tests/rls/');
  });
});
