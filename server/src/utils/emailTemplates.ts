export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ComplaintEmailTemplateParams {
  recipientName: string;
  title: string;
  description: string;
  issueId: string;
  issueTitle: string;
  actionUrl: string;
  details?: Array<{ label: string; value: string }>;
}

export function buildComplaintEmailHtml(
  params: ComplaintEmailTemplateParams,
): { html: string; text: string } {
  const safeRecipient = escapeHtml(params.recipientName);
  const safeTitle = escapeHtml(params.title);
  const safeDescription = escapeHtml(params.description);
  const safeIssueId = escapeHtml(params.issueId);
  const safeIssueTitle = escapeHtml(params.issueTitle);
  const safeActionUrl = escapeHtml(params.actionUrl);

  const detailRowsHtml = (params.details ?? [])
    .map(
      (item) => `
        <tr>
          <td style="padding:6px 0;color:#64748b;font-size:13px;font-weight:600;width:140px;vertical-align:top;">${escapeHtml(item.label)}</td>
          <td style="padding:6px 0;color:#0f172a;font-size:13px;vertical-align:top;">${escapeHtml(item.value)}</td>
        </tr>`,
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(90deg,#0369a1,#1d4ed8);padding:20px 28px;">
              <span style="display:inline-block;background-color:rgba(255,255,255,0.18);color:#ffffff;font-weight:800;font-size:12px;letter-spacing:0.06em;padding:5px 10px;border-radius:8px;vertical-align:middle;">CV</span>
              <span style="color:#ffffff;font-size:18px;font-weight:700;margin-left:10px;vertical-align:middle;">CIVIIC</span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 8px 0;font-size:12px;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;color:#1d4ed8;">Civic Issue Notification</p>
              <h1 style="margin:0 0 16px 0;font-size:22px;line-height:1.3;color:#0f172a;">${safeTitle}</h1>
              <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">Hello ${safeRecipient},</p>
              <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#334155;">${safeDescription}</p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin-bottom:24px;">
                <tr>
                  <td style="padding:6px 0;color:#64748b;font-size:13px;font-weight:600;width:140px;vertical-align:top;">Complaint ID</td>
                  <td style="padding:6px 0;color:#0f172a;font-size:13px;font-family:monospace;vertical-align:top;">${safeIssueId}</td>
                </tr>
                <tr>
                  <td style="padding:6px 0;color:#64748b;font-size:13px;font-weight:600;width:140px;vertical-align:top;">Complaint Title</td>
                  <td style="padding:6px 0;color:#0f172a;font-size:13px;font-weight:600;vertical-align:top;">${safeIssueTitle}</td>
                </tr>
                ${detailRowsHtml}
              </table>
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="border-radius:10px;background-color:#1d4ed8;">
                    <a href="${safeActionUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">View Complaint Details</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 28px;font-size:12px;line-height:1.5;color:#64748b;">
              You are receiving this email because you are involved in this civic complaint on CIVIIC. Please do not reply directly to this automated message.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const detailLinesText = (params.details ?? [])
    .map((item) => `${item.label}: ${item.value}`)
    .join('\n');

  const text = [
    `CIVIIC - ${params.title}`,
    '',
    `Hello ${params.recipientName},`,
    '',
    params.description,
    '',
    `Complaint ID: ${params.issueId}`,
    `Complaint Title: ${params.issueTitle}`,
    ...(detailLinesText ? [detailLinesText] : []),
    '',
    `View Complaint Details: ${params.actionUrl}`,
  ].join('\n');

  return { html, text };
}
