import { NextResponse } from "next/server";

export async function PATCH() {
  return NextResponse.json(
    {
      error:
        "Passwörter sind deaktiviert. Die Anmeldung erfolgt ausschließlich über Discord.",
    },
    { status: 410 }
  );
}
