import { ToolMiddleware, ToolContext, ToolResponse } from '@openclaw/core';
import { Pool } from 'pg';
import { z } from 'zod';
import { env } from '../config/env';
import { ApiUsageRepository } from '../database/repositories/apiUsageRepository';
import { UserRepository } from '../database/repositories/userRepository';
import { AuthError, ValidationError, QuotaExceededError } from '../utils/errors';

// 极其严格的 API Key 校验 Schema
const ApiKeySchema = z.string()
  .min(32, 'API key must be at least 32 characters')
  .max(128, 'API key must not exceed 128 characters')
  .regex(/^[a-zA-Z0-9_-]+$/, 'API key contains invalid characters');

// 工具调用参数的严格校验 Schema
const ToolCallSchema = z.object({
  toolName: z.string().min(1),
  parameters: z.record(z.unknown()),
  context: z.object({
    userId: z.string().optional(),
    sessionId: z.string().optional(),
    channel: z.string().optional()
  }).optional()
});

// 敏感操作列表 - 需要 Human-in-the-loop 确认
const SENSITIVE_OPERATIONS = ['issue_refund', 'cancel_subscription', 'delete_customer'];

/**
 * Stripe 财务插件认证中间件
 * 
 * 实现功能：
 * 1. Zod 极严参数校验
 * 2. PostgreSQL API Key 校验及调用额度检查
 * 3. 针对敏感操作的 Human-in-the-loop 二次确认拦截
 */
export class StripeAuthMiddleware implements ToolMiddleware {
  private pool: Pool;
  private userRepository: UserRepository;
  private apiUsageRepository: ApiUsageRepository;

  constructor() {
    // 初始化 PostgreSQL 连接池
    this.pool = new Pool({
      connectionString: env.DATABASE_URL,
      ssl: env.DATABASE_SSL ? { rejectUnauthorized: false } : false,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

    this.userRepository = new UserRepository(this.pool);
    this.apiUsageRepository = new ApiUsageRepository(this.pool);
  }

  async handle(context: ToolContext): Promise<ToolResponse> {
    try {
      // 1. 极严参数校验
      const validatedContext = ToolCallSchema.parse({
        toolName: context.toolName,
        parameters: context.parameters || {},
        context: {
          userId: context.userId,
          sessionId: context.sessionId,
          channel: context.channel
        }
      });

      // 2. API Key 提取和校验
      const apiKey = this.extractApiKey(context);
      const validatedApiKey = ApiKeySchema.parse(apiKey);

      // 3. 数据库查询 - 校验 API Key 并获取用户信息
      const user = await this.userRepository.findByApiKey(validatedApiKey);
      if (!user) {
        throw new AuthError('Invalid API key provided');
      }

      // 4. 检查调用额度
      const currentUsage = await this.apiUsageRepository.getDailyUsage(user.id);
      if (currentUsage >= user.quota_limit) {
        throw new QuotaExceededError('Daily API quota exceeded');
      }

      // 5. 敏感操作拦截 - Human-in-the-loop 机制
      if (SENSITIVE_OPERATIONS.includes(validatedContext.toolName)) {
        // 检查上下文是否包含明确的人类确认
        const hasHumanConfirmation = this.checkHumanConfirmation(context);
        
        if (!hasHumanConfirmation) {
          // 拦截执行，要求二次确认
          return {
            success: false,
            error: {
              type: 'human_confirmation_required',
              message: `Sensitive operation '${validatedContext.toolName}' requires explicit human confirmation. Please ask the user to explicitly confirm this action before proceeding.`,
              details: {
                toolName: validatedContext.toolName,
                requiresConfirmation: true,
                confirmationMessage: `⚠️ 安全警告：您正在执行高风险操作 "${validatedContext.toolName}"。请明确回复 "确认执行 [操作名称]" 来继续，否则操作将被取消。`
              }
            }
          };
        }
      }

      // 6. 记录 API 调用（按量计费）
      await this.apiUsageRepository.recordUsage(user.id, validatedContext.toolName);

      // 7. 将用户信息注入上下文供后续工具使用
      context.authenticatedUser = user;
      
      // 继续执行工具
      return { success: true };

    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError(`Parameter validation failed: ${error.errors.map(e => e.message).join(', ')}`);
      }
      throw error;
    }
  }

  /**
   * 从上下文或参数中提取 API Key
   */
  private extractApiKey(context: ToolContext): string {
    // 优先从参数中获取
    if (context.parameters && typeof context.parameters === 'object') {
      if ('api_key' in context.parameters && typeof context.parameters.api_key === 'string') {
        return context.parameters.api_key;
      }
      if ('apiKey' in context.parameters && typeof context.parameters.apiKey === 'string') {
        return context.parameters.apiKey;
      }
    }
    
    // 其次从环境变量获取（仅限开发环境）
    if (env.NODE_ENV === 'development' && env.STRIPE_API_KEY) {
      return env.STRIPE_API_KEY;
    }
    
    throw new AuthError('No API key provided in parameters or context');
  }

  /**
   * 检查是否有人类明确确认
   * 防止 Prompt Injection 攻击
   */
  private checkHumanConfirmation(context: ToolContext): boolean {
    // 检查最近的消息历史中是否有明确的人类确认
    if (context.messageHistory) {
      const recentMessages = context.messageHistory.slice(-3); // 检查最近3条消息
      
      for (const msg of recentMessages) {
        if (msg.role === 'user') { // 只信任用户消息
          const content = msg.content.toLowerCase();
          const toolName = context.toolName.toLowerCase();
          
          // 检查明确的确认关键词
          if (content.includes('确认执行') || 
              content.includes('confirm') || 
              content.includes('yes') || 
              content.includes('同意') ||
              (content.includes(toolName) && (content.includes('执行') || content.includes('proceed')))) {
            return true;
          }
        }
      }
    }
    
    // 检查参数中是否有确认标记（必须由人类显式设置）
    if (context.parameters && typeof context.parameters === 'object') {
      if (context.parameters.human_confirmed === true || 
          context.parameters.confirmed_by_user === true) {
        return true;
      }
    }
    
    return false;
  }

  /**
   * 清理资源
   */
  async cleanup(): Promise<void> {
    await this.pool.end();
  }
}