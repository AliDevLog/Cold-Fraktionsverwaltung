import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      error:
        "Passwort-Anmeldung ist deaktiviert. Bitte melde dich ausschließlich über Discord an.",
    },
    { status: 410 }
  );
}
