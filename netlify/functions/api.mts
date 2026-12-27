import { getStore } from '@netlify/blobs';
import type { Config } from '@netlify/functions';
import { api } from '../../lib/api.mjs';

export default (req: Request) =>
  api(req, {
    store: getStore({ name: 'meta-a-dois', consistency: 'strong' }),
    password: Netlify.env.get('SENHA_DO_CASAL'),
  });

export const config: Config = { path: ['/api/state', '/api/marks', '/api/names'] };
