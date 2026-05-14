const { query, isConnected } = require("../config/database");

async function safeQuery(sql, binds = {}, options = {}) {
  if (!(await isConnected())) {
    return { rows: [], metaData: [] };
  }
  return query(sql, binds, options);
}

async function safeExecute(sql, binds = {}, options = {}) {
  if (!(await isConnected())) {
    return { rowsAffected: 0 };
  }
  return query(sql, binds, options);
}

module.exports = {
  safeQuery,
  safeExecute,
};
