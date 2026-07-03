export function validate(schema) {
  return (req, res, next) => {
    const errors = [];
    const body = req.body || {};

    for (const [field, rules] of Object.entries(schema)) {
      const value = body[field];

      if (rules.required && (value === undefined || value === null || value === "")) {
        errors.push({ field, message: `${field} is required` });
        continue;
      }

      if (value !== undefined && value !== null) {
        if (rules.type === "string" && typeof value !== "string")
          errors.push({ field, message: `${field} must be a string` });
        if (rules.type === "number" && typeof value !== "number")
          errors.push({ field, message: `${field} must be a number` });
        if (rules.type === "boolean" && typeof value !== "boolean")
          errors.push({ field, message: `${field} must be a boolean` });
        if (rules.type === "array" && !Array.isArray(value))
          errors.push({ field, message: `${field} must be an array` });
        if (rules.enum && !rules.enum.includes(value))
          errors.push({ field, message: `${field} must be one of: ${rules.enum.join(", ")}` });
        if (rules.maxLength && typeof value === "string" && value.length > rules.maxLength)
          errors.push({ field, message: `${field} exceeds max length of ${rules.maxLength}` });
      }
    }

    if (errors.length > 0) {
      return res.status(422).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid request body", details: errors },
      });
    }
    next();
  };
}
