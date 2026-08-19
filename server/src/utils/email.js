const nodemailer = require('nodemailer');

async function sendEmail(to, subject, text, html) {
  if (!process.env.EMAIL_HOST) {
    console.warn('Email not configured – skipping send to', to);
    return;
  }
  const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: process.env.EMAIL_PORT,
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
  });
  await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to,
    subject,
    text,
    html: html || text
  });
}

async function sendResetEmail(to, token) {
  const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password?token=${token}`;
  await sendEmail(to, 'Password reset', `Reset your password: ${resetUrl}`, `<p>Reset your password <a href="${resetUrl}">here</a></p>`);
}

module.exports = { sendResetEmail, sendEmail };
