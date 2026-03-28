import { dbPool } from '../db';

/**
 * Repository for tracking API usage and billing
 */
export class ApiUsageRepository {
  /**
   * Record API usage for billing purposes
   */
  static async recordUsage(userId: string, endpoint: string, creditsUsed: number = 1): Promise<void> {
    const query = `
      INSERT INTO api_usage (user_id, endpoint_called, credits_used, timestamp)
      VALUES ($1, $2, $3, NOW())
    `;
    
    await dbPool.query(query, [userId, endpoint, creditsUsed]);
  }

  /**
   * Get daily usage for a user
   */
  static async getDailyUsage(userId: string): Promise<number> {
    const query = `
      SELECT COALESCE(SUM(credits_used), 0) as total_credits
      FROM api_usage 
      WHERE user_id = $1 
      AND timestamp >= DATE_TRUNC('day', NOW())
    `;
    
    const result = await dbPool.query(query, [userId]);
    return parseInt(result.rows[0].total_credits);
  }

  /**
   * Get monthly usage statistics
   */
  static async getMonthlyUsageStats(userId: string): Promise<{
    totalCalls: number;
    totalCredits: number;
    endpoints: Array<{ endpoint: string; calls: number; credits: number }>;
  }> {
    const query = `
      SELECT 
        COUNT(*) as total_calls,
        COALESCE(SUM(credits_used), 0) as total_credits,
        json_agg(
          json_build_object(
            'endpoint', endpoint_called,
            'calls', endpoint_count,
            'credits', endpoint_credits
          )
        ) as endpoints
      FROM (
        SELECT 
          endpoint_called,
          COUNT(*) as endpoint_count,
          COALESCE(SUM(credits_used), 0) as endpoint_credits
        FROM api_usage 
        WHERE user_id = $1 
        AND timestamp >= DATE_TRUNC('month', NOW())
        GROUP BY endpoint_called
      ) as endpoint_stats
    `;
    
    const result = await dbPool.query(query, [userId]);
    if (result.rows.length === 0) {
      return { totalCalls: 0, totalCredits: 0, endpoints: [] };
    }
    
    const row = result.rows[0];
    return {
      totalCalls: parseInt(row.total_calls),
      totalCredits: parseInt(row.total_credits),
      endpoints: row.endpoints || []
    };
  }
}