/**
 * Get full name from user object with first_name and last_name fields
 * Supports both old 'name' field (for backward compatibility) and new 'first_name'/'last_name' fields
 */
export function getFullName(user) {
  if (!user) return 'User';
  
  // Support legacy 'name' field if it exists
  if (user.name) return user.name;
  
  // Use first_name and last_name if available
  const first = user.first_name || '';
  const last = user.last_name || '';
  const fullName = `${first} ${last}`.trim();
  
  return fullName || user.email?.split('@')[0] || 'User';
}

/**
 * Get avatar character from user object
 */
export function getAvatarChar(user) {
  if (!user) return 'U';
  const name = getFullName(user);
  return name[0].toUpperCase();
}
