import { getStore } from '@netlify/blobs';
import type { Config } from '@netlify/functions';
import { login } from '../../lib/api.mjs';

export default (req: Request) =>
  login(req, {
    store: getStore({ name: 'meta-a-dois', consistency: 'strong' }),
    password: Netlify.env.get('SENHA_DO_CASAL'),
  });

export const config: Config = { path: '/api/login', method: 'POST' };
