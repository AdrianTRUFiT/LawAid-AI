import { endpoint } from './_lib/http.js';
import { restoreAccess } from './_lib/core.js';

export default endpoint(async function restore(cfg, body) {
  return restoreAccess(cfg, { email: body.email, code: body.code });
}, { limit: 8 });
