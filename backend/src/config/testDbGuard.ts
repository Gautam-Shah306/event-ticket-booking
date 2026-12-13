export function assertTestDatabaseUrl(url: string | undefined): string {
  if (!url || url.trim().length === 0) {
    throw new Error('Refusing to run integration tests: test database URL is not set');
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('Refusing to run integration tests: invalid database URL');
  }

  if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
    throw new Error('Refusing to run integration tests: database URL must be PostgreSQL');
  }

  const dbName = parsed.pathname.replace(/^\//, '');
  if (!dbName.endsWith('_test')) {
    throw new Error(
      `Refusing to run integration tests on non-test database "${dbName || '(empty)'}"`,
    );
  }

  return url;
}
