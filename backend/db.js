const sql = require('mssql');
require('dotenv').config();

const dbConfig = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: '127.0.0.1',
  port: 1433,
  database: process.env.DB_NAME,
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
};

const poolPromise = new sql.ConnectionPool(dbConfig)
  .connect()
  .then((pool) => {
    console.log('✅ Đã kết nối thành công tới SQL Server (SneakerStoreDB)!');
    return pool;
  })
  .catch((err) => {
    console.error('❌ Lỗi kết nối SQL Server:', err.message);
  });

module.exports = { sql, poolPromise };