import { handlers } from "../../../../auth";
import { authEnabled } from "../../../../lib/signin-config";

// Sign-in routes exist only once a way to sign in is set up (see lib/signin-config.ts).
const off = () => new Response("Not found", { status: 404 });

export const GET = authEnabled ? handlers.GET : off;
export const POST = authEnabled ? handlers.POST : off;
