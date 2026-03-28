import { Pool, QueryResult } from 'pg';
import { config } from '../config';

// PostgreSQL connection pool
export const dbPool = new Pool({
  connectionString: config.DATABASE_URL,
  ssl: config.DATABASE_SSL ? { rejectUnauthorized: false } : false,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Database repository for API key management
export class ApiKeyRepository {
  /**
   * Validate API key and increment usage counter
   */
  static async validateAndRecordUsage(apiKey: string): Promise<{
    isValid: boolean;
    userId?: string;
    usageCount?: number;
    planLimit?: number;
  }> {
    const client = await dbPool.connect();
    try {
      // Start transaction
      await client.query('BEGIN');
      
      // Validate API key and get user info
      const validationQuery = `
        SELECT 
          ak.user_id,
          ak.is_active,
          ak.expires_at,
          u.plan_limit,
          u.usage_count
        FROM api_keys ak
        JOIN users u ON ak.user_id = u.id
        WHERE ak.api_key = $1
        AND ak.is_active = true
        AND (ak.expires_at IS NULL OR ak.expires_at > NOW())
      `;
      
      const result = await client.query(validationQuery, [apiKey]);
      
      if (result.rows.length === 0) {
        await client.query('ROLLBACK');
        return { isValid: false };
      }
      
      const row = result.rows[0];
      const { user_id, plan_limit, usage_count } = row;
      
      // Check if usage limit exceeded
      if (usage_count >= plan_limit) {
        await client.query('ROLLBACK');
        return { 
          isValid: false, 
          userId: user_id,
          usageCount: usage_count,
          planLimit: plan_limit
        };
      }
      
      // Increment usage counter
      const updateQuery = `
        UPDATE users 
        SET usage_count = usage_count + 1, updated_at = NOW()
        WHERE id = $1
        RETURNING usage_count
      `;
      
      const updateResult = await client.query(updateQuery, [user_id]);
      const newUsageCount = updateResult.rows[0].usage_count;
      
      await client.query('COMMIT');
      
      return {
        isValid: true,
        userId: user_id,
        usageCount: newUsageCount,
        planLimit: plan_limit
      };
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Database error in validateAndRecordUsage:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Rotate API key for a user (OAuth-like rotation)
   */
  static async rotateApiKey(userId: string, oldApiKey: string): Promise<string | null> {
    const client = await dbPool.connect();
    try {
      await client.query('BEGIN');
      
      // Verify old key belongs to user
      const verifyQuery = `
        SELECT id FROM api_keys 
        WHERE user_id = $1 AND api_key = $2 AND is_active = true
      `;
      const verifyResult = await client.query(verifyQuery, [userId, oldApiKey]);
      
      if (verifyResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return null;
      }
      
      // Deactivate old key
      await client.query(
        'UPDATE api_keys SET is_active = false, updated_at = NOW() WHERE api_key = $1',
        [oldApiKey]
      );
      
      // Generate new key
      const newApiKey = `sk_live_${Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)}`;
      
      // Insert new key
      await client.query(
        `INSERT INTO api_keys (user_id, api_key, created_at, updated_at) 
         VALUES ($1, $2, NOW(), NOW())`,
        [userId, newApiKey]
      );
      
      await client.query('COMMIT');
      return newApiKey;
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Database error in rotateApiKey:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get current usage stats for a user
   */
  static async getUsageStats(userId: string): Promise<{
    usageCount: number;
    planLimit: number;
    resetDate: Date;
  } | null> {
    const query = `
      SELECT usage_count, plan_limit, 
             DATE_TRUNC('month', NOW() + INTERVAL '1 month') as reset_date
      FROM users 
      WHERE id = $1
    `;
    
    const result = await dbPool.query(query, [userId]);
    if (result.rows.length === 0) {
      return null;
    }
    
    const row = result.rows[0];
    return {
      usageCount: row.usage_count,
      planLimit: row.plan_limit,
      resetDate: row.reset_date
    };
  }
}