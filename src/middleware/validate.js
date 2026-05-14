const { sendError } = require("../utils/responseHelper");

function validate(schema, property = "body") {
  return (req, res, next) => {
    const { error } = schema.validate(req[property], { abortEarly: false });
    if (error) {
      const details = error.details.map((d) => d.message);
      return sendError(res, 400, "Dados inválidos", details);
    }
    next();
  };
}

module.exports = { validate };
