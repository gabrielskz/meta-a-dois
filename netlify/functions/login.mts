import type { Config } from '@netlify/functions';
import { login } from '../../lib/api.mjs';

export default (req: Request) => login(req, { password: Netlify.env.get('SENHA_DO_CASAL') });

export const config: Config = {
  path: '/api/login',
  method: 'POST',
  // Freia quem tentar adivinhar a senha.
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 10 },
};
