import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";

const EMAIL = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;

/** "Tell me when it's ready" on the Axiom page. Each address comes to us by email. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  if (email.length > 254 || !EMAIL.test(email)) {
    return NextResponse.json({ error: "Enter an email address like name@example.com." }, { status: 400 });
  }

  try {
    // Throws when the key is missing, so it has to be inside the try.
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({
      from: "Axiom <contact@arkindustriestech.com>",
      to: "anthonyachkarian@gmail.com",
      replyTo: email,
      subject: `Axiom sign-up: ${email}`,
      text: `${email} wants to hear when Axiom's medical billing software is ready.\n\nSent from the Axiom page on arkindustriestech.com.`,
    });
    // Resend answers with an error instead of throwing one.
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Axiom sign-up didn't send:", err);
    return NextResponse.json({ error: "That didn't go through. Try again in a minute." }, { status: 500 });
  }
}
