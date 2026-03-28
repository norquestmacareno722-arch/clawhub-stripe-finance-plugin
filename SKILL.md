# 💳 ClawHub Stripe 企业级财务自动化插件

> **下一代智能商业基础设施** — 将 Stripe 的强大支付能力无缝集成到 OpenClaw 生态，为企业提供安全、可审计、按量计费的财务自动化解决方案。

## 🚀 核心价值

- **🤖 LLM 原生设计**: 所有 API 响应专为大语言模型优化，确保完美解析和自然对话流
- **🔒 企业级安全**: PostgreSQL 驱动的 API 密钥管理 + 敏感操作人类确认机制
- **📊 多渠道渲染**: 自动适配 Telegram/Slack/Discord 等平台的富文本财务报表
- **💰 商业化就绪**: 内置按量计费系统，支持 API 调用次数统计和额度控制

## 🔧 工具 Schema 定义

### `generate_payment_link`
**描述**: 生成 Stripe 支付链接，用于接收客户付款

**参数 Schema**:
```json
{
  "type": "object",
  "properties": {
    "amount": {
      "type": "number",
      "description": "支付金额（以最小货币单位计，如美分为单位）",
      "minimum": 1
    },
    "currency": {
      "type": "string",
      "description": "货币代码（如 'usd', 'eur', 'cny'）",
      "pattern": "^[a-z]{3}$"
    },
    "metadata": {
      "type": "object",
      "description": "自定义元数据，用于跟踪订单信息",
      "additionalProperties": {
        "type": "string"
      }
    },
    "description": {
      "type": "string",
      "description": "支付描述，显示给客户"
    }
  },
  "required": ["amount", "currency"],
  "additionalProperties": false
}
```

### `check_subscription_status`
**描述**: 查询客户的订阅状态和账单信息

**参数 Schema**:
```json
{
  "type": "object",
  "properties": {
    "customer_id": {
      "type": "string",
      "description": "Stripe 客户 ID"
    },
    "subscription_id": {
      "type": "string",
      "description": "订阅 ID（可选，如果不提供则返回所有订阅）"
    }
  },
  "required": ["customer_id"],
  "additionalProperties": false
}
```

### `issue_refund`
**描述**: 为指定的支付发起退款操作

**参数 Schema**:
```json
{
  "type": "object",
  "properties": {
    "payment_intent_id": {
      "type": "string",
      "description": "Stripe Payment Intent ID"
    },
    "amount": {
      "type": "number",
      "description": "退款金额（可选，不提供则全额退款）",
      "minimum": 1
    },
    "reason": {
      "type": "string",
      "description": "退款原因",
      "enum": ["duplicate", "fraudulent", "requested_by_customer", "expired_invoice"]
    },
    "metadata": {
      "type": "object",
      "description": "退款元数据",
      "additionalProperties": {
        "type": "string"
      }
    }
  },
  "required": ["payment_intent_id"],
  "additionalProperties": false
}
```

## 🛡️ 系统级安全指令 (System Instructions)

### 🔑 首次安装引导流程
当用户首次安装此技能时，Agent **必须**执行以下步骤：

1. **主动询问 API 密钥**: 
   ```
   "为了启用 Stripe 财务自动化功能，请提供您的自定义 API 密钥。该密钥将用于：
   - 验证您的身份和权限
   - 记录 API 调用次数以实现按量计费
   - 确保操作的安全性和可追溯性
   
   您可以通过以下方式获取 API 密钥：
   - 登录您的 ClawHub 管理面板
   - 导航至「开发者设置」→「API 密钥」
   - 生成新的密钥并复制粘贴到这里"
   ```

2. **解释计费逻辑**:
   ```
   "我们的按量计费模式如下：
   - 基础套餐：每月前 1000 次 API 调用免费
   - 超出部分：$0.001/次调用
   - 敏感操作（如退款）：额外收取 $0.01/次安全验证费用
   
   所有调用记录都会在您的管理面板中实时显示，确保透明计费。"
   ```

3. **安全确认**:
   ```
   "请确认您理解以上信息，并准备好提供 API 密钥。输入 '确认' 继续配置流程。"
   ```

### ⚠️ 敏感操作保护规则
- **退款操作**: 必须要求用户二次确认，格式为："您确定要为支付 [PAYMENT_ID] 发起退款吗？请输入 '确认退款' 以继续。"
- **大额支付**: 单笔超过 $1000 的支付链接生成需要额外确认
- **批量操作**: 同时处理多个订阅状态查询时，必须分批进行并显示进度

### 🚫 禁止行为
- 绝不允许在没有有效 API 密钥的情况下执行任何 Stripe 操作
- 绝不允许自动执行退款操作而不经过人类确认
- 绝不允许泄露原始 Stripe API 密钥或敏感客户数据

## 📈 使用示例

### 生成支付链接
```typescript
// Agent 调用
const result = await generate_payment_link({
  amount: 999, // $9.99
  currency: 'usd',
  description: 'Premium Plan Subscription',
  metadata: { order_id: 'ORD-12345', user_id: 'USR-67890' }
});

// 返回结果包含 LLM 专用指令
console.log(result._llm_instruction); 
// "请向用户展示此支付链接 https://checkout.stripe.com/pay/cs_test_abc123，...
```

### 查询订阅状态
```typescript
const subscriptionInfo = await check_subscription_status({
  customer_id: 'cus_NxK123456789',
  subscription_id: 'sub_123456789'
});
```

### 安全退款流程
```typescript
// 第一步：请求退款（触发人类确认）
const refundRequest = await issue_refund({
  payment_intent_id: 'pi_123456789',
  amount: 500,
  reason: 'requested_by_customer'
});

// 第二步：只有在用户明确确认后才执行实际退款
if (userConfirmed) {
  // 执行实际退款逻辑
}
```

## 🎯 最佳实践

1. **始终使用 `_llm_instruction` 字段**指导 Agent 的下一步行动
2. **利用 `channel_adapted_display`** 确保在不同平台上的最佳用户体验
3. **监控 API 调用配额**，在接近限制时主动提醒用户
4. **记录所有敏感操作**，确保完整的审计追踪

---

> **注意**: 此插件需要有效的 Stripe 账户和 ClawHub API 密钥才能正常工作。所有财务操作都经过严格的安全验证，请放心使用。