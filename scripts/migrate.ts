#!/usr/bin/env ts-node

import 'dotenv/config';
import { Pool } from 'pg';
import * as fs from 'fs';
import * as path from 'path';

// Initialize database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

async function runMigration() {
  console.log('🚀 Starting database migration...');
  
  try {
    // Read schema file
    const schemaPath = path.join(__dirname, '../src/database/schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    
    // Execute schema creation
    await pool.query(schemaSql);
    console.log('✅ Database tables created successfully!');
    
    // Insert test user with correct field names
    const insertTestUser = `
      INSERT INTO users (api_key, plan_type, max_daily_credits, is_active)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (api_key) DO NOTHING
    `;
    
    await pool.query(insertTestUser, [
      'test_key_123',
      'enterprise',
      100,
      true
    ]);
    
    console.log('✅ Test user inserted successfully!');
    
    // Verify the test user exists
    const verifyQuery = 'SELECT id, api_key, max_daily_credits FROM users WHERE api_key = $1';
    const result = await pool.query(verifyQuery, ['test_key_123']);
    
    if (result.rows.length > 0) {
      console.log('✅ Verification successful:');
      console.log(`   User ID: ${result.rows[0].id}`);
      console.log(`   API Key: ${result.rows[0].api_key}`);
      console.log(`   Max Daily Credits: ${result.rows[0].max_daily_credits}`);
    }
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

// Run migration if called directly
if (require.main === module) {
  runMigration().catch(console.error);
}