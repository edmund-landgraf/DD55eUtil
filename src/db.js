const sql = require("mssql/msnodesqlv8");

const connectionString =
  process.env.DB_CONNECTION_STRING ||
  [
    "Driver={SQL Server Native Client 11.0}",
    `Server=${process.env.DB_SERVER || "localhost"}`,
    `Database=${process.env.DB_NAME || "DD35Util"}`,
    "Trusted_Connection=Yes",
    "Encrypt=no",
    "TrustServerCertificate=Yes"
  ].join(";");

const config = {
  connectionString,
  pool: {
    max: Number(process.env.DB_POOL_MAX || 10),
    min: 0,
    idleTimeoutMillis: 30000
  }
};

let poolPromise;

function getPool() {
  if (!poolPromise) {
    poolPromise = sql.connect(config);
  }

  return poolPromise;
}

function normalizeRows(rows) {
  return rows.map((row) => {
    const normalized = {};
    for (const [key, value] of Object.entries(row)) {
      normalized[key] = value;
    }
    return normalized;
  });
}

async function query(sqlText, inputs = []) {
  const pool = await getPool();
  const request = pool.request();

  for (const input of inputs) {
    request.input(input.name, input.type, input.value);
  }

  const result = await request.query(sqlText);
  return normalizeRows(result.recordset || []);
}

async function querySingle(sqlText, inputs = []) {
  const rows = await query(sqlText, inputs);
  return rows[0] || null;
}

module.exports = {
  sql,
  query,
  querySingle
};
