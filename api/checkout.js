import { endpoint } from './_lib/http.js';
import { createCheckout } from './_lib/core.js';

export default endpoint(async function checkout(cfg, body, ctx) {
  return createCheckout(cfg, { origin: ctx.origin, email: body.email, product: body.product, token: body.token });
}, { limit: 10 });
