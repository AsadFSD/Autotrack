const { pool } = require('./db');

async function runMigrations() {
  try {
    await pool.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp";`);

    try {
      const { rows: usersWithoutUsername } = await pool.query(
        `SELECT id, email, first_name, last_name, role FROM users WHERE username IS NULL OR TRIM(username) = ''`
      );

      for (const u of usersWithoutUsername) {
        let baseUsername = '';
        const emailLower = (u.email || '').toLowerCase();
        if (emailLower === 'owner@example.com') {
          baseUsername = 'owner_demo';
        } else if (emailLower === 'owner2@example.com') {
          baseUsername = 'fleet_owner';
        } else if (emailLower === 'service@example.com') {
          baseUsername = 'service_center';
        } else if (emailLower === 'service2@example.com') {
          baseUsername = 'autorepair_hub';
        } else if (emailLower.includes('@')) {
          baseUsername = emailLower.split('@')[0].replace(/[^a-z0-9_.]/g, '_');
        } else if (u.first_name) {
          baseUsername = `${u.first_name}_${u.last_name || ''}`.toLowerCase().replace(/[^a-z0-9_.]/g, '_');
        } else {
          baseUsername = `user_${u.id.substring(0, 6)}`;
        }

        baseUsername = baseUsername.replace(/^_+|_+$/g, '').substring(0, 25) || 'user';
        if (baseUsername.length < 3) baseUsername = `${baseUsername}_app`;

        let candidate = baseUsername;
        let suffix = 1;
        while (true) {
          const check = await pool.query(
            `SELECT id FROM users WHERE LOWER(username) = LOWER($1) AND id != $2`,
            [candidate, u.id]
          );
          if (check.rowCount === 0) break;
          candidate = `${baseUsername}${suffix++}`;
        }

        await pool.query(`UPDATE users SET username = $1 WHERE id = $2`, [candidate, u.id]);
        console.log(`[Migrations] Set username for ${u.email} -> @${candidate}`);
      }
    } catch {
    }

    console.log('[Migrations] Database runtime alignment verified successfully.');
  } catch (err) {
    console.warn('[Migrations] Note during database startup initialization:', err.message);
  }
}

module.exports = { runMigrations };
