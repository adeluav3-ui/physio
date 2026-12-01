import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const ALLOWED_TYPES = [
    "image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif",
    "video/mp4", "video/webm", "video/quicktime", "video/3gpp", "video/3gpp2",
    "application/pdf",
];

export async function POST(req: Request): Promise<NextResponse> {
    const body = await req.json() as HandleUploadBody;

    // Token-generation requests come from the browser and carry the session cookie.
    // Upload-completed callbacks are verified internally by handleUpload via the token signature.
    if (body.type === "blob.generate-client-token") {
        const token = (await cookies()).get("physio_token")?.value;
        if (!token) return NextResponse.json({ message: "Unauthorised" }, { status: 401 });
    }

    try {
        const jsonResponse = await handleUpload({
            body,
            request: req,
            onBeforeGenerateToken: async () => ({
                allowedContentTypes: ALLOWED_TYPES,
                maximumSizeInBytes: 50 * 1024 * 1024,
                addRandomSuffix: true,
            }),
            onUploadCompleted: async () => { /* no-op */ },
        });
        return NextResponse.json(jsonResponse);
    } catch (err) {
        return NextResponse.json({ error: (err as Error).message }, { status: 400 });
    }
}
