// Simple test script for Stripe plugin - Zero dependency version
import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

// Mock database operations
const DB_FILE = join(__dirname, '..', 'db.json');

interface User {
  id: string;
  api_key: string;
  credits: number;
}

interface ApiUsage {
  id: string;
  user_id: string;
  endpoint_called: string;
  credits_used: number;
  timestamp: string;
}

// Read database
function readDB(): { users: User[], api_usage: ApiUsage[] } {
  try {
    const data = readFileSync(DB_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    // Initialize with test data
    const initialData = {
      users: [
        { id: 'u1', api_key: 'test_key_123', credits: 100 }
      ],
      api_usage: []
    };
    writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2));
    return initialData;
  }
}

// Write database
function writeDB(data: { users: User[], api_usage: ApiUsage[] }): void {
  writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// Authenticate API key
function authenticateApiKey(apiKey: string): { success: boolean; user?: User; message?: string } {
  const db = readDB();
  const user = db.users.find(u => u.api_key === apiKey);
  
  if (!user) {
    return { success: false, message: 'Invalid API key' };
  }
  
  if (user.credits <= 0) {
    return { success: false, message: 'Insufficient credits' };
  }
  
  return { success: true, user };
}

// Deduct credits
function deductCredits(userId: string, amount: number): boolean {
  const db = readDB();
  const userIndex = db.users.findIndex(u => u.id === userId);
  
  if (userIndex === -1 || db.users[userIndex].credits < amount) {
    return false;
  }
  
  db.users[userIndex].credits -= amount;
  
  // Record usage
  const usage: ApiUsage = {
    id: `usage_${Date.now()}`,
    user_id: userId,
    endpoint_called: 'generate_payment_link',
    credits_used: amount,
    timestamp: new Date().toISOString()
  };
  
  db.api_usage.push(usage);
  writeDB(db);
  return true;
}

// Mock generate payment link
async function mockGeneratePaymentLink(amount: number, currency: string, metadata: any = {}) {
  const apiKey = 'test_key_123';
  
  // Authenticate
  const authResult = authenticateApiKey(apiKey);
  if (!authResult.success) {
    throw new Error(authResult.message);
  }
  
  const user = authResult.user!;
  
  // Deduct credits (1 credit per call)
  const success = deductCredits(user.id, 1);
  if (!success) {
    throw new Error('Failed to deduct credits');
  }
  
  // Generate mock payment link
  const mockLink = "https://checkout.stripe.com/pay/cs_test_mock888";
  
  // Return response with LLM instruction
  return {
    success: true,
    paymentLink: mockLink,
    amount: amount,
    currency: currency,
    _llm_instruction: `请向用户展示此支付链接 ${mockLink}，并提示用户在支付完成后回复'已支付'，以便我调用查单工具。`,
    remainingCredits: user.credits - 1
  };
}

// Main test execution
async function main() {
  console.log('🚀 Starting Stripe Plugin Mock Test...');
  console.log('Using API Key: test_key_123');
  console.log('Generating $50.00 USD payment link...\n');
  
  try {
    const result = await mockGeneratePaymentLink(5000, 'usd', { 
      description: 'Test payment',
      customer_email: 'test@example.com'
    });
    
    console.log('✅ SUCCESS! Payment link generated:');
    console.log('----------------------------------------');
    console.log(`🔗 Payment Link: ${result.paymentLink}`);
    console.log(`💰 Amount: $${(result.amount / 100).toFixed(2)} ${result.currency.toUpperCase()}`);
    console.log(`📊 Remaining Credits: ${result.remainingCredits}`);
    console.log('\n🤖 LLM Instruction:');
    console.log(`   ${result._llm_instruction}`);
    console.log('----------------------------------------');
    console.log('\n🎉 Mock test completed successfully!');
    
  } catch (error: any) {
    console.error('❌ ERROR:', error.message);
    process.exit(1);
  }
}

// Run the test
main().catch(console.error);