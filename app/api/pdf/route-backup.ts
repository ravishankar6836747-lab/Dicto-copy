import { NextResponse } from "next/server";
import pdfParse from "pdf-parse";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File) || file.type !== "application/pdf") {
      return NextResponse.json(
        { error: "Please upload a valid PDF file." },
        { status: 400 }
      );
    }

    if (file.size > 15 * 1024 * 1024) {
      return NextResponse.json(
        { error: "PDF must be smaller than 15 MB." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await pdfParse(buffer);
    const fullText = result.text?.trim() ?? "";

    if (!fullText) {
      return NextResponse.json(
        { error: "No selectable text found. This may be a scanned/image-only PDF." },
        { status: 422 }
      );
    }

    return NextResponse.json({
      text: fullText,
      pages: result.numpages,
      fileName: file.name,
    });
  } catch (error) {
    console.error("PDF reading error:", error);

    return NextResponse.json(
      { error: "PDF could not be read. Please try another PDF." },
      { status: 500 }
    );
  }
}
