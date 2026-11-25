const nodemailer = require('nodemailer');
const templates = require('./emailTemplates');
const emailLogModel = require('../models/emailLog.model');

async function sendEmail(to, subject, text, html, options = {}) {
  const host = process.env.SMTP_HOST || process.env.EMAIL_HOST;
  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
  const port = parseInt(process.env.SMTP_PORT || process.env.EMAIL_PORT || '587', 10);
  const secure = process.env.SMTP_SECURE === 'true' || process.env.EMAIL_SECURE === 'true';
  const from = process.env.EMAIL_FROM || `"AutoTrack" <${user}>`;
  const type = options.type || 'system_notification';
  const userId = options.userId || null;

  if (!pass) {
    console.log(`[email] (Simulated / Dev Dispatch) To: ${to} | Subject: "${subject}" | Type: ${type}`);
    try {
      await emailLogModel.insertLog({
        userId,
        email: to,
        type,
        status: 'sent',
        sentAt: new Date()
      });
    } catch {
    }
    return { success: true, simulated: true };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass }
    });

    await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html: html || text
    });

    console.log(`[email] Dispatched live email to ${to} ("${subject}")`);

    try {
      await emailLogModel.insertLog({
        userId,
        email: to,
        type,
        status: 'sent',
        sentAt: new Date()
      });
    } catch {
    }

    return { success: true };
  } catch (err) {
    console.error(`[email] Failed to send email to ${to}:`, err.message);
    try {
      await emailLogModel.insertLog({
        userId,
        email: to,
        type,
        status: 'failed',
        sentAt: new Date()
      });
    } catch {
    }
    return { success: false, error: err.message };
  }
}

async function sendConfirmationEmail(user) {
  const frontendUrl = process.env.FRONTEND_URL || process.env.CLIENT_URL;
  const userName = user.name || user.username || user.first_name || 'Vehicle Owner';
  const { subject, html } = templates.accountConfirmation({
    userName,
    userEmail: user.email,
    role: user.role,
    frontendUrl
  });

  const text = `Welcome to AutoTrack, ${userName}! Your account has been created successfully. Sign in to your dashboard at: ${frontendUrl}/login`;
  return await sendEmail(user.email, subject, text, html, {
    userId: user.id,
    type: 'account_confirmation'
  });
}

async function sendResetEmail(to, token, userName = null) {
  const frontendUrl = process.env.FRONTEND_URL || process.env.CLIENT_URL;
  const resetUrl = `${frontendUrl}/reset-password?token=${token}`;
  const { subject, html } = templates.passwordResetTemplate({
    userName: userName || 'Valued User',
    resetUrl
  });

  const text = `Reset your AutoTrack password by visiting this link: ${resetUrl} (Valid for 1 hour).`;
  return await sendEmail(to, subject, text, html, {
    type: 'password_reset'
  });
}

module.exports = { 
  sendResetEmail, 
  sendConfirmationEmail, 
  sendEmail 
};
