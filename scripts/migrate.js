require('dotenv').config({ path: '.env.local' })
const { drizzle } = require('drizzle-orm/node-postgres')
const { migrate } = require('drizzle-orm/node-postgres/migrator')
const { Pool } = require('pg')

async function main() {
  console.log('🚀 Starting database migration...')
  
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  })

  const db = drizzle(pool)

  try {
    await migrate(db, { migrationsFolder: './migrations' })
    console.log('✅ Migration completed successfully!')
  } catch (error) {
    console.error('❌ Migration failed:', error)
    process.exit(1)
  } finally {
    await pool.end()
  }
}

main().catch((error) => {
  console.error('💥 Migration script error:', error)
  process.exit(1)
})