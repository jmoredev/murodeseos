/**
 * Runs the SQL row-level-security tests in supabase/tests/rls/ against the local
 * Supabase stack (`supabase start` must be running). Each file runs in its own
 * psql session inside the database container. The files leave no data behind:
 * most run inside a transaction that ends in ROLLBACK, and the ones that need a
 * real second session commit their fixtures and delete them at the end.
 *
 * Usage: `pnpm test:rls` (CI runs the same command in .github/workflows/e2e.yml).
 * A failing assertion raises an exception, psql stops (ON_ERROR_STOP) and this
 * script exits non-zero.
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const RLS_DIR = path.join('supabase', 'tests', 'rls');

/** The Supabase CLI names the database container `supabase_db_<project_id>`. */
export function dbContainerName(configToml: string): string {
  const match = configToml.match(/^\s*project_id\s*=\s*"([^"]+)"/m);
  if (!match) {
    throw new Error('supabase/config.toml no tiene project_id');
  }
  return `supabase_db_${match[1]}`;
}

/** The .sql files to run, in name order; an empty folder is an error, not a pass. */
export function rlsTestFiles(names: string[]): string[] {
  const files = names.filter((name) => name.endsWith('.sql')).sort();
  if (files.length === 0) {
    throw new Error('No hay pruebas .sql en supabase/tests/rls/');
  }
  return files;
}

function main(): number {
  const container = dbContainerName(readFileSync(path.join('supabase', 'config.toml'), 'utf8'));
  const files = rlsTestFiles(readdirSync(RLS_DIR));
  for (const file of files) {
    console.log(`\n▶ ${file}`);
    const result = spawnSync(
      'docker',
      ['exec', '-i', container, 'psql', '-U', 'postgres', '-d', 'postgres', '-q', '-v', 'ON_ERROR_STOP=1'],
      { input: readFileSync(path.join(RLS_DIR, file)), stdio: ['pipe', 'inherit', 'inherit'] },
    );
    if (result.error) {
      console.error(`No se pudo ejecutar docker: ${result.error.message}`);
      return 1;
    }
    if (result.status !== 0) {
      console.error(`✗ ${file} falló (psql salió con ${result.status}).`);
      return 1;
    }
  }
  console.log(`\n✓ ${files.length} pruebas RLS en verde.`);
  return 0;
}

if (process.argv[1] && /run-rls-tests\.ts$/.test(process.argv[1])) {
  try {
    process.exit(main());
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
