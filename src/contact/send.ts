import type { ContactConfig } from "./config.ts";
import { contactEmailInput } from "./email.ts";
import type { ContactMessage } from "./fields.ts";

export async function sendContactMessage(config: ContactConfig, message: ContactMessage) {
  const { SESClient, SendEmailCommand } = await import("@aws-sdk/client-ses");
  const client = new SESClient({
    region: config.region,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  await client.send(new SendEmailCommand(contactEmailInput(config, message)));
}
