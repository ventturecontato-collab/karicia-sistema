export function requireScope(scope) {
  return (req, res, next) => {
    if (!req.apiKey?.scopes?.includes(scope)) {
      return res.status(403).json({
        error: { code: "FORBIDDEN", message: `Missing required scope: ${scope}` },
      });
    }
    next();
  };
}
