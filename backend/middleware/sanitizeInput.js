const stripMongoOperators = (value, parentKey = '') => {
  if (typeof value === 'string') {
    // Do not trim passwords in case a user intentionally uses leading/trailing spaces
    return parentKey.toLowerCase().includes('password') ? value : value.trim();
  }

  if (Array.isArray(value)) {
    return value.map((item) => stripMongoOperators(item, parentKey));
  }

  if (value && typeof value === 'object') {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      // Block MongoDB query/projection operator injection ($gt, $ne, $where, dotted paths)
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = stripMongoOperators(val, key);
    }
    return clean;
  }

  return value;
};

/**
 * Sanitizes req.body, req.query, and req.params against NoSQL operator injection.
 */
const sanitizeInput = (req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = stripMongoOperators(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = stripMongoOperators(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = stripMongoOperators(req.params);
  }
  next();
};

module.exports = sanitizeInput;
