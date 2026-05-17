const brandColor = "#FF5A5F";

const baseTemplate = (content: string) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f7f7f7; color: #333; }
    .wrapper { max-width: 600px; margin: 40px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
    .header { background-color: ${brandColor}; padding: 32px 40px; text-align: center; }
    .header h1 { color: #ffffff; font-size: 28px; font-weight: 700; letter-spacing: -0.5px; }
    .header span { color: #ffffff; opacity: 0.85; font-size: 13px; }
    .body { padding: 40px; }
    .body h2 { font-size: 22px; color: #222; margin-bottom: 12px; }
    .body p { font-size: 15px; line-height: 1.7; color: #555; margin-bottom: 16px; }
    .detail-box { background: #f9f9f9; border-left: 4px solid ${brandColor}; border-radius: 6px; padding: 20px 24px; margin: 24px 0; }
    .detail-box table { width: 100%; border-collapse: collapse; }
    .detail-box td { padding: 6px 0; font-size: 14px; color: #444; }
    .detail-box td:first-child { font-weight: 600; width: 40%; color: #222; }
    .btn { display: inline-block; margin: 24px 0 8px; padding: 14px 32px; background-color: ${brandColor}; color: #ffffff !important; text-decoration: none; border-radius: 8px; font-size: 15px; font-weight: 600; letter-spacing: 0.3px; }
    .notice { font-size: 13px; color: #999; margin-top: 8px; }
    .divider { border: none; border-top: 1px solid #eeeeee; margin: 28px 0; }
    .footer { background-color: #fafafa; padding: 24px 40px; text-align: center; border-top: 1px solid #eee; }
    .footer p { font-size: 12px; color: #aaa; line-height: 1.6; }
    .footer a { color: ${brandColor}; text-decoration: none; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <h1>Airbnb</h1>
      <span>Belong anywhere</span>
    </div>
    <div class="body">
      ${content}
    </div>
    <div class="footer">
      <p>
        © ${new Date().getFullYear()} Airbnb, Inc. · 
        <a href="#">Privacy Policy</a> · 
        <a href="#">Terms of Service</a>
      </p>
      <p style="margin-top: 6px;">You're receiving this email because you have an account with us.</p>
    </div>
  </div>
</body>
</html>
`;

const FRONTEND_URL = process.env["FRONTEND_URL"] || "http://localhost:5173";

// Welcome Email
export function welcomeEmail(name: string, role: string): string {
  const isHost = role === "HOST";

  const ctaBlock = isHost
    ? `
      <p>As a <strong>Host</strong>, you can list your space and start earning. It only takes a few minutes to create your first listing.</p>
      <a href="${FRONTEND_URL}/host/listings/new" class="btn">Create Your First Listing</a>
    `
    : `
      <p>As a <strong>Guest</strong>, you have access to thousands of unique stays around the world. Start exploring and find your perfect place.</p>
      <a href="${FRONTEND_URL}/listings" class="btn">Explore Listings</a>
    `;

  return baseTemplate(`
    <h2>Welcome to Airbnb, ${name}! 🎉</h2>
    <p>We're thrilled to have you on board. Your account has been created successfully and you're ready to go.</p>
    ${ctaBlock}
    <hr class="divider" />
    <p class="notice">If you didn't create this account, please contact our support team immediately.</p>
  `);
}

// Booking Confirmation Email
export function bookingConfirmationEmail(
  guestName: string,
  listingTitle: string,
  location: string,
  checkIn: string,
  checkOut: string,
  totalPrice: number,
): string {
  return baseTemplate(`
    <h2>Your booking is confirmed, ${guestName}! ✅</h2>
    <p>Great news — your reservation has been confirmed. Here's a summary of your trip:</p>

    <div class="detail-box">
      <table>
        <tr><td>Listing</td><td>${listingTitle}</td></tr>
        <tr><td>Location</td><td>${location}</td></tr>
        <tr><td>Check-in</td><td>${checkIn}</td></tr>
        <tr><td>Check-out</td><td>${checkOut}</td></tr>
        <tr><td>Total Price</td><td><strong>$${totalPrice.toFixed(2)}</strong></td></tr>
      </table>
    </div>

    <p>You'll receive another notification once the host confirms your booking.</p>

    <hr class="divider" />

    <p style="font-size: 13px; color: #888;">
      <strong>Cancellation Policy:</strong> Cancellations made at least 48 hours before check-in are eligible for a full refund. 
      Cancellations within 48 hours of check-in may not be refunded. Please review the listing's cancellation policy for full details.
    </p>
  `);
}

// Booking cancellation email
export function bookingCancellationEmail(
  guestName: string,
  listingTitle: string,
  checkIn: string,
  checkOut: string,
): string {
  return baseTemplate(`
    <h2>Your booking has been cancelled, ${guestName}</h2>
    <p>We're sorry to hear your plans have changed. Your booking for the following listing has been successfully cancelled:</p>

    <div class="detail-box">
      <table>
        <tr><td>Listing</td><td>${listingTitle}</td></tr>
        <tr><td>Check-in</td><td>${checkIn}</td></tr>
        <tr><td>Check-out</td><td>${checkOut}</td></tr>
      </table>
    </div>

    <p>If you're eligible for a refund, it will be processed within 5–7 business days depending on your payment method.</p>
    <p>Don't let this stop your travels — there are thousands of great listings waiting for you.</p>

    <a href="${FRONTEND_URL}/listings" class="btn">Find Another Listing</a>

    <hr class="divider" />

    <p class="notice">If you did not request this cancellation, please contact our support team immediately.</p>
  `);
}

// New booking request (host notification for pending bookings)
export function newBookingRequestEmail(
  hostName: string,
  guestName: string,
  listingTitle: string,
  checkIn: string,
  checkOut: string,
  totalPrice: number,
): string {
  return baseTemplate(`
    <h2>New booking request, ${hostName}!</h2>
    <p><strong>${guestName}</strong> has requested to book your listing. Review and respond to keep your response rate high.</p>

    <div class="detail-box">
      <table>
        <tr><td>Listing</td><td>${listingTitle}</td></tr>
        <tr><td>Guest</td><td>${guestName}</td></tr>
        <tr><td>Check-in</td><td>${checkIn}</td></tr>
        <tr><td>Check-out</td><td>${checkOut}</td></tr>
        <tr><td>Total Price</td><td><strong>$${totalPrice.toFixed(2)}</strong></td></tr>
      </table>
    </div>

    <p>Please respond within 24 hours to maintain your response rate.</p>
    <a href="${FRONTEND_URL}/host/bookings" class="btn">Review Booking Request</a>

    <hr class="divider" />
    <p class="notice">If you have any issues, contact our support team.</p>
  `);
}

// New message notification
export function newMessageEmail(recipientName: string, senderName: string, conversationId: string): string {
  return baseTemplate(`
    <h2>New message from ${senderName}</h2>
    <p>You have a new message waiting for you. Click below to read and reply.</p>
    <a href="${FRONTEND_URL}/messages/${conversationId}" class="btn">View Message</a>
    <hr class="divider" />
    <p class="notice">To stop these emails, update your notification preferences in settings.</p>
  `);
}

// New review notification (for host)
export function newReviewEmail(hostName: string, listingTitle: string, listingId: string): string {
  return baseTemplate(`
    <h2>New review on "${listingTitle}"</h2>
    <p>Hi ${hostName}, a guest has left a review on your listing. Log in to read it and respond.</p>
    <a href="${FRONTEND_URL}/host/reviews" class="btn">View Review</a>
    <hr class="divider" />
    <p class="notice">To stop these emails, update your notification preferences in settings.</p>
  `);
}

// Password reset
export function passwordResetEmail(name: string, resetLink: string): string {
  return baseTemplate(`
    <h2>Reset your password, ${name}</h2>
    <p>We received a request to reset the password for your Airbnb account. Click the button below to choose a new password:</p>

    <a href="${resetLink}" class="btn">Reset My Password</a>

    <p class="notice">This link will expire in <strong>1 hour</strong>. After that, you'll need to request a new reset link.</p>

    <hr class="divider" />

    <p style="font-size: 13px; color: #999;">
      If you did not request a password reset, you can safely ignore this email. 
      Your password will remain unchanged and no action is required.
    </p>

    <p style="font-size: 12px; color: #bbb; margin-top: 12px;">
      For security, never share this link with anyone. Airbnb will never ask for your password.
    </p>
  `);
}
