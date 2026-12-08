import { NextResponse } from 'next/server';
import { addAdminRequest, listAdmins } from '../../../../lib/db';
import { mailer, MAIL_FROM, BRAND_BN } from '@/lib/mailer';
import { escapeHtml } from '@/lib/escape-html';
import { notifyAdmins } from '@/lib/writer-mail';
import { rateLimit } from '@/lib/rate-limit';
import connectDB from '@/lib/mongoose';
import { AdminInvite } from '@/lib/models';
import { isInviteUsable, usableInviteFilter } from '@/lib/admin-invite';


export async function POST(req: Request) {
    const limited = await rateLimit(req, 'request-admin', 5, 600);
    if (limited) return limited;

    try {
        const body = await req.json();
        
        const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 100) : '';
        const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
        const token = typeof body?.invite === 'string' ? body.invite : '';

        // ✅ Validation
        if (!name || !email) {
            return NextResponse.json({
                success: false,
                message: 'নাম এবং ইমেইল প্রবেশ করুন'
            }, { status: 400 });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return NextResponse.json({
                success: false,
                message: 'বৈধ ইমেইল প্রবেশ করুন'
            }, { status: 400 });
        }

        await connectDB();
        if (!(await isInviteUsable(token))) {
            return NextResponse.json({
                success: false,
                message: 'এই আমন্ত্রণ লিংকটি আর কার্যকর নেই। নতুন লিংকের জন্য একজন অ্যাডমিনের সাথে যোগাযোগ করুন।',
                error: 'INVALID_INVITE'
            }, { status: 403 });
        }

        // ✅ Check if email already exists
        const admins = await listAdmins();
        const existingAdmin = admins.find(a => a.email.toLowerCase() === email);

        if (existingAdmin) {
            return NextResponse.json({
                success: false,
                message: 'এই ইমেইল ইতিমধ্যে রেজিস্ট্রেশন করেছে। লগিন করুন বা অন্য ইমেইল ব্যবহার করুন।',
                error: 'DUPLICATE_EMAIL'
            }, { status: 409 });
        }

        // ✅ Registration is invite-only: consume the one-time link atomically
        // (a second submit with the same link finds no usable invite).
        const invite = await AdminInvite.findOneAndUpdate(
            usableInviteFilter(token),
            { $set: { usedAt: new Date(), usedByEmail: email } },
            { new: true }
        ) as { _id: unknown; createdBy?: string } | null;
        if (!invite) {
            return NextResponse.json({
                success: false,
                message: 'এই আমন্ত্রণ লিংকটি আর কার্যকর নেই। নতুন লিংকের জন্য একজন অ্যাডমিনের সাথে যোগাযোগ করুন।',
                error: 'INVALID_INVITE'
            }, { status: 403 });
        }

        // ✅ Add new admin request (role "requested" — an admin must approve it)
        try {
            await addAdminRequest({ name, email, invitedBy: invite.createdBy });
        } catch (err) {
            // Give the link back if the account could not be created
            await AdminInvite.updateOne({ _id: invite._id }, { $unset: { usedAt: 1, usedByEmail: 1 } });
            throw err;
        }

        // Tell the team someone is waiting for approval
        await notifyAdmins('নতুন অ্যাডমিন রেজিস্ট্রেশন', [
            `${name} অ্যাডমিন হওয়ার জন্য রেজিস্ট্রেশন করেছেন। লগইন করে অনুমোদন দিন বা বাতিল করুন।`,
        ], [['নাম', name], ['ইমেইল', email], ['আমন্ত্রণ দিয়েছেন', invite.createdBy]], '/admin/dashboard?section=requested');
        
        // ✅ Send confirmation email with NextAuth verification flow
        try {
            const baseUrl = process.env.NEXTAUTH_URL;
            const pendingPageUrl = `${baseUrl}/admin/pending`;
            
            const emailHtml = `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: Arial, sans-serif; background-color: #f5f5f5; margin: 0; padding: 0; }
                    .container { max-width: 600px; margin: 20px auto; background-color: white; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); overflow: hidden; }
                    .header { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 30px; text-align: center; }
                    .header h1 { margin: 0; font-size: 28px; }
                    .content { padding: 40px 30px; }
                    .content p { color: #333; line-height: 1.6; margin: 15px 0; }
                    .button-container { text-align: center; margin: 30px 0; }
                    .button { background-color: #10b981; color: white; text-decoration: none; padding: 15px 40px; border-radius: 5px; display: inline-block; font-weight: bold; font-size: 16px; }
                    .button:hover { background-color: #059669; }
                    .footer { background-color: #f9f9f9; padding: 20px; text-align: center; color: #666; font-size: 12px; border-top: 1px solid #eee; }
                    .info-box { background-color: #f0fdf4; border-left: 4px solid #10b981; padding: 15px; margin: 20px 0; color: #166534; }
                    .warning-box { background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; color: #92400e; }
                    .step { background-color: #f3f4f6; padding: 12px; margin: 10px 0; border-radius: 5px; }
                    .step-title { font-weight: bold; color: #374151; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1>🎉 স্বাগতম!</h1>
                    </div>
                    <div class="content">
                        <p>আপনাকে স্বাগতম, <strong>${escapeHtml(name)}</strong></p>
                        <p>আপনার এডমিন অ্যাকাউন্ট রেজিস্ট্রেশন অনুরোধ সফলভাবে গৃহীত হয়েছে।</p>
                        
                        <div class="info-box">
                            <strong>📋 পরবর্তী ধাপ:</strong><br/>
                            নিচের বোতাম ক্লিক করুন এবং আপনার অনুমোদনের স্ট্যাটাস দেখুন।
                        </div>

                        <p style="text-align: center; margin-top: 30px;"><strong>আপনার অ্যাকাউন্ট অ্যাক্টিভেট করুন:</strong></p>
                        
                        <div class="button-container">
                            <a href="${pendingPageUrl}" class="button">📝 অনুমোদনের অপেক্ষায় পেজ দেখুন</a>
                        </div>

                        <p style="text-align: center; color: #666; font-size: 13px; margin-top: 15px;">অথবা এই লিঙ্ক অনুলিপি করুন:<br/><span style="word-break: break-all; color: #667eea;">${pendingPageUrl}</span></p>

                        <div class="warning-box">
                            <strong>ℹ️ প্রক্রিয়া:</strong><br/>
                            1️⃣ উপরের বোতাম ক্লিক করুন<br/>
                            2️⃣ আপনার ইমেইল দিয়ে লগইন করুন<br/>
                            3️⃣ একটি সাইন-ইন লিঙ্ক এই ইমেইলে পাঠানো হবে<br/>
                            4️⃣ সেই লিঙ্ক ক্লিক করে verified হন<br/>
                            5️⃣ অনুমোদনের জন্য অপেক্ষা করুন ⏳
                        </div>

                        <p style="margin-top: 30px;">আপনার সহযোগিতার জন্য ধন্যবাদ!<br/><strong>${BRAND_BN}</strong></p>
                    </div>
                    <div class="footer">
                        <p>© ${new Date().getFullYear()} ${BRAND_BN}। সর্বাধিকার সংরক্ষিত।</p>
                        <p>এটি একটি স্বয়ংক্রিয় বার্তা। এই ইমেলের উত্তর দেবেন না।</p>
                    </div>
                </div>
            </body>
            </html>
            `;

            console.log('📧 Sending registration confirmation email to:', email);
            await mailer.sendMail({
                from: MAIL_FROM,
                to: email,
                subject: `✅ ${BRAND_BN} অ্যাডমিন রেজিস্ট্রেশন সফল!`,
                html: emailHtml,
            });
            console.log('✅ Registration confirmation email sent successfully to:', email);
        } catch (emailError) {
            console.error('⚠️ Warning: Failed to send confirmation email:', emailError);
            // Continue anyway - admin is registered even if email fails
        }

        return NextResponse.json({
            success: true,
            message: 'রেজিস্ট্রেশন সফল। ইমেইলে কনফার্মেশন বার্তা পাঠানো হয়েছে।'
        });
    } catch (error) {
        console.error('Request admin error:', error);
        return NextResponse.json({
            success: false,
            message: 'কোনো ত্রুটি ঘটেছে'
        }, { status: 500 });
    }
}
