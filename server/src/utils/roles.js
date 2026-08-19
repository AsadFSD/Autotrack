function isPrivileged(role) {
  if (!role) return false;
  const r = String(role).toUpperCase();
  return ['ADMIN', 'MECHANIC', 'SERVICE', 'SERVICE_CENTER'].includes(r);
}
module.exports = { isPrivileged };
