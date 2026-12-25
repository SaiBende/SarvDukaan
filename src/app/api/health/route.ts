import { connection, NextResponse } from "next/server";

export async function GET() {
  await connection();

  return NextResponse.json({
    service: "sarvdukaan",
    status: "ok",
    timestamp: new Date().toISOString(),
  });
}
