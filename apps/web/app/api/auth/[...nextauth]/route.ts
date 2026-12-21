import { authEnabled, handlers } from "../../../../auth";

// Sign-in routes exist only once the Google keys are set (see auth.ts).
const off = () => new Response("Not found", { status: 404 });

export const GET = authEnabled ? handlers.GET : off;
export const POST = authEnabled ? handlers.POST : off;
