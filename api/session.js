import { endpoint } from './_lib/http.js';
import { checkPass } from './_lib/core.js';

export default endpoint(async function session(cfg, body) {
  return checkPass(cfg, { token: body.token });
}, { limit: 60 });
