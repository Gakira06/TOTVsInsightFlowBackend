function sendSuccess(res, data, status = 200) {
  return res.status(status).json(data);
}

function sendError(res, status, message, details = null) {
  const body = { error: message };
  if (details) body.details = details;
  return res.status(status).json(body);
}

module.exports = { sendSuccess, sendError };
