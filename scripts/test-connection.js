require('dotenv').config({ path: '.env.local' })
const { Pool } = require('pg')

console.log('DATABASE_URL:', process.env.DATABASE_URL)

async function testConnection() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  })

  try {
    const client = await pool.connect()
    const result = await client.query('SELECT NOW()')
    console.log('✅ Connection successful:', result.rows[0])
    client.release()
  } catch (error) {
    console.error('❌ Connection failed:', error.message)
  } finally {
    await pool.end()
  }
}

testConnection()