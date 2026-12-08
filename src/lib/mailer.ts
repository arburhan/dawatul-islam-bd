import nodemailer from 'nodemailer';

// One shared SMTP transporter for every email the site sends.
export const mailer = nodemailer.createTransport({
    host: process.env.EMAIL_SERVER || 'smtp.gmail.com',
    port: Number(process.env.EMAIL_PORT || 587),
    secure: Number(process.env.EMAIL_PORT || 587) === 465,
    auth: {
        user: process.env.EMAIL_FROM || '',
        pass: process.env.APP_PASSWORD || process.env.EMAIL_PASSWORD || '',
    },
});

export const BRAND_BN = 'দাওয়াতুল ইসলাম বাংলাদেশ';
export const BRAND_EN = 'Dawatul Islam Bangladesh';

/** "From" header with a readable sender name. */
export const MAIL_FROM = `"${BRAND_EN}" <${process.env.EMAIL_FROM || ''}>`;
