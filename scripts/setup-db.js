require('dotenv').config({ path: '.env.local' })
const { Pool } = require('pg')

async function setupDatabase() {
  console.log('🔧 Setting up database extensions and functions...')
  
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  })

  try {
    const client = await pool.connect()

    // Create extensions
    await client.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"')
    await client.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"')
    
    // Create custom function for updated_at triggers
    await client.query(`
      CREATE OR REPLACE FUNCTION update_updated_at_column()
      RETURNS TRIGGER AS $$
      BEGIN
          NEW.updated_at = NOW();
          RETURN NEW;
      END;
      $$ language 'plpgsql';
    `)

    console.log('✅ Database setup completed successfully!')
    
    client.release()
  } catch (error) {
    console.error('❌ Database setup failed:', error)
    process.exit(1)
  } finally {
    await pool.end()
  }
}

setupDatabase().catch((error) => {
  console.error('💥 Setup script error:', error)
  process.exit(1)
})