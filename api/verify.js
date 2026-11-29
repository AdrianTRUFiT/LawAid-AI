import { endpoint } from './_lib/http.js';
import { verifyCheckout } from './_lib/core.js';

export default endpoint(async function verify(cfg, body) {
  return verifyCheckout(cfg, { sessionId: body.sessionId });
}, { limit: 30 });
