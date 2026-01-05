import { registerAs } from '@nestjs/config';

const parseExpiresIn = (value: string): number => {
  const match = value.match(/^(\d+)([smhd])$/);
  if (!match) return 3600000; // default 1h
  const num = parseInt(match[1]);
  const unit = match[2];
  switch (unit) {
    case 's':
      return num * 1000;
    case 'm':
      return num * 60 * 1000;
    case 'h':
      return num * 60 * 60 * 1000;
    case 'd':
      return num * 24 * 60 * 60 * 1000;
    default:
      return 3600000;
  }
};

export default registerAs('jwt', () => ({
  secret: process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this',
  expiresIn: parseExpiresIn(process.env.JWT_EXPIRES_IN || '7d'),
}));
