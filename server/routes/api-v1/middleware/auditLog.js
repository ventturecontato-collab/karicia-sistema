export default function auditLog(sbFetch) {
  return (req, res, next) => {
    const startTime = Date.now();

    res.on("finish", () => {
      if (!req.apiKey) return;

      sbFetch("api_access_logs", "POST", {
        api_key_id: req.apiKey.id,
        clinic_id: req.clinicId,
        method: req.method,
        path: req.originalUrl,
        status_code: res.statusCode,
        ip_address: req.ip || req.connection?.remoteAddress || null,
        user_agent: req.get("user-agent") || null,
        response_time_ms: Date.now() - startTime,
      }).catch((err) => console.error("[api-v1] Audit log error:", err.message));
    });

    next();
  };
}
