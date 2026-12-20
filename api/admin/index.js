import { catalog, endpoint, method } from '../../server/db.js';
import { requireAdmin } from '../../server/auth.js';
export default endpoint(async (req,res) => { method(req,['GET']); requireAdmin(req); res.setHeader('Cache-Control','no-store'); res.json({ ...await catalog(), isAdmin:true }); });
