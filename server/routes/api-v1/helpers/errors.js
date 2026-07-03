export function errorResponse(res, statusCode, code, message, details) {
  return res.status(statusCode).json({
    error: { code, message, ...(details ? { details } : {}) },
  });
}

export function apiErrorHandler(err, _req, res, _next) {
  console.error("[api-v1] Error:", err.message);

  if (err.status && err.status >= 400 && err.status < 500) {
    return errorResponse(res, err.status, "SUPABASE_ERROR", err.message);
  }

  return errorResponse(res, 500, "INTERNAL_ERROR", "Internal server error");
}
