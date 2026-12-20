import { catalog, endpoint, method } from '../server/db.js';
export default endpoint(async (req,res) => { method(req,['GET']); res.setHeader('Cache-Control','public, s-maxage=10, stale-while-revalidate=30'); res.json(await catalog()); });
