const { pool } = require('../config/db');

const tableCache = new Map();
const columnCache = new Map();

async function hasTable(tableName) {
  if (tableCache.has(tableName)) return tableCache.get(tableName);
  const { rows } = await pool.query(
    `SELECT EXISTS (
       SELECT 1
       FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = $1
     ) AS ok`,
    [tableName]
  );
  const ok = !!rows[0]?.ok;
  tableCache.set(tableName, ok);
  return ok;
}

async function hasColumn(tableName, columnName) {
  const key = `${tableName}.${columnName}`;
  if (columnCache.has(key)) return columnCache.get(key);
  const { rows } = await pool.query(
    `SELECT EXISTS (
       SELECT 1
       FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = $1
         AND column_name = $2
     ) AS ok`,
    [tableName, columnName]
  );
  const ok = !!rows[0]?.ok;
  columnCache.set(key, ok);
  return ok;
}

module.exports = { hasTable, hasColumn };
