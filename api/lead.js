import { endpoint } from './_lib/http.js';
import { submitLead } from './_lib/lead.js';

export default endpoint(async function lead(_cfg, body) {
  return submitLead(process.env, body);
}, { limit: 5 });
