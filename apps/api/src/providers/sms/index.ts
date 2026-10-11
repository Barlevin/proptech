import { logger } from '../../lib/logger';

export interface SmsProvider {
  send(phone: string, message: string): Promise<void>;
}

class MockSmsProvider implements SmsProvider {
  async send(phone: string, message: string) {
    logger.info({ phone, message }, '[mock-sms] message sent');
  }
}

export const smsProvider: SmsProvider = new MockSmsProvider();
