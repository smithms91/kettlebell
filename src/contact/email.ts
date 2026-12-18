import type { ContactConfig } from "./config.ts";
import type { ContactMessage } from "./fields.ts";

export function contactEmailInput(config: ContactConfig, message: ContactMessage) {
  return {
    Source: config.fromEmail,
    Destination: { ToAddresses: [config.toEmail] },
    ReplyToAddresses: [message.email],
    Message: {
      Subject: { Charset: "UTF-8", Data: `KettleClub contact: ${message.subject}` },
      Body: {
        Text: {
          Charset: "UTF-8",
          Data: `Subject: ${message.subject}\nName: ${message.name}\nEmail: ${message.email}\n\n${message.message}\n`,
        },
      },
    },
  };
}
