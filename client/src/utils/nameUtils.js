export function getFullName(user) {
  if (!user) return 'User';

  if (user.name) return user.name;
  const first = user.first_name || '';
  const last = user.last_name || '';
  const fullName = `${first} ${last}`.trim();
  
  return fullName || user.email?.split('@')[0] || 'User';
}
export function getAvatarChar(user) {
  if (!user) return 'U';
  const name = getFullName(user);
  return name[0].toUpperCase();
}
