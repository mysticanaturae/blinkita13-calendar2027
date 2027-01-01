const handler = require("../../../../lib/api-handlers/profiles-restore");

module.exports = async function profileRestoreRoute(req, res) {
  const id = String(req.query?.id || "").trim();
  req.query = { ...(req.query || {}), id };
  return handler(req, res);
};
