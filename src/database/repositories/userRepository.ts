import { Pool } from 'pg';
import { env } from '../../config/env';

export class UserRepository {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  /**
   * Find user by API key with validation
   */
  async findByApiKey(apiKey: string) {
    const query = `
      SELECT 
        u.id,
        u.stripe_customer_id,
        u.plan_type,
        u.quota_limit,
        u.created_at,
        ak.created_at as api_key_created_at
      FROM users u
      JOIN api_keys ak ON u.id = ak.user_id
      WHERE ak.api_key = $1
      AND ak.is_active = true
      AND (ak.expires_at IS NULL OR ak.expires_at > NOW())
    `;
    
    const result = await this.pool.query(query, [apiKey]);
    return result.rows[0] || null;
  }

  /**
   * Create a new user with API key
   */
  async createWithApiKey(userData: {
    stripeCustomerId?: string;
    planType: string;
    quotaLimit: number;
    apiKey: string;
  }) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      
      // Insert user
      const userQuery = `
        INSERT INTO users (stripe_customer_id, plan_type, quota_limit, created_at)
        VALUES ($1, $2, $3, NOW())
        RETURNING id
      `;
      const userResult = await client.query(userQuery, [
        userData.stripeCustomerId,
        userData.planType,
        userData.quotaLimit
      ]);
      
      const userId = userResult.rows[0].id;
      
      // Insert API key
      const apiKeyQuery = `
        INSERT INTO api_keys (user_id, api_key, created_at, is_active)
        VALUES ($1, $2, NOW(), true)
      `;
      await client.query(apiKeyQuery, [userId, userData.apiKey]);
      
      await client.query('COMMIT');
      return { id: userId };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Update user's quota limit
   */
  async updateQuota(userId: string, newQuota: number) {
    const query = `
      UPDATE users 
      SET quota_limit = $1, updated_at = NOW()
      WHERE id = $2
      RETURNING *
    `;
    
    const result = await this.pool.query(query, [newQuota, userId]);
    return result.rows[0] || null;
  }
}