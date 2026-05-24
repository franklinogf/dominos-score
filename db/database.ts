import migrations from '@/drizzle/migrations';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import * as SQLite from 'expo-sqlite';
import * as schema from './schema';

export const expoDB = SQLite.openDatabaseSync('db.db');

export const db = drizzle(expoDB, { schema });

// Function to delete/close the database connection for cleanup
export function deleteDatabase() {
  try {
    expoDB.closeSync();
    console.log('Database connection closed');
    SQLite.deleteDatabaseSync('db.db');
    console.log('Database deleted');
  } catch (error) {
    console.error('Error closing database:', error);
  }
}

export async function initializeDatabase() {
  try {
    await migrate(db, migrations);
    console.log('Database migrated successfully');

    await assertRequiredTablesExist();
  } catch (error) {
    console.error('Database initialization error:', error);
    throw error;
  }
}

async function assertRequiredTablesExist() {
  const requiredTables = ['games', 'players', 'players_rounds', 'rounds'];
  const rows = await db.all<{ name: string }>(
    sql`SELECT name FROM sqlite_master WHERE type = 'table'`,
  );
  const tableNames = new Set(rows.map((row) => row.name));
  const missingTables = requiredTables.filter(
    (table) => !tableNames.has(table),
  );

  if (missingTables.length > 0) {
    throw new Error(
      `Database migration missing tables: ${missingTables.join(', ')}`,
    );
  }
}
