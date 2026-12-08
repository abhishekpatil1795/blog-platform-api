const { z } = require('zod');

const email = z.string().trim().email().transform(v => v.toLowerCase());
const password = z.string().min(8).max(72);
const register = z.object({ name: z.string().trim().min(2).max(80), email, password });
const login = z.object({ email, password });
const post = z.object({ title: z.string().trim().min(3).max(160), content: z.string().trim().min(10).max(100000), excerpt: z.string().trim().max(300).optional(), tags: z.array(z.string().trim().min(1).max(30)).max(10).optional(), published: z.boolean().optional() });
const postUpdate = post.partial();
const comment = z.object({ content: z.string().trim().min(1).max(2000) });
const pagination = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(10), search: z.string().trim().max(100).optional(), tag: z.string().trim().max(30).optional() });

function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) return res.status(400).json({ error: 'Validation failed', details: result.error.flatten().fieldErrors });
    req[source] = result.data;
    next();
  };
}
module.exports = { register, login, post, postUpdate, comment, pagination, validate };
