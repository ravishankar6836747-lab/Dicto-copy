import { NextResponse } from "next/server";
import { spawn } from "child_process";


const pythonCode = `
import sys, json
import pymupdf
import pytesseract
from PIL import Image, ImageEnhance, ImageFilter
from io import BytesIO

data = sys.stdin.buffer.read()
doc = pymupdf.open(stream=data, filetype="pdf")

all_text = []

for page_number, page in enumerate(doc):
    text = page.get_text().strip()

    if len(text) < 30:
        pix = page.get_pixmap(matrix=pymupdf.Matrix(2.5, 2.5), alpha=False)
        img = Image.open(BytesIO(pix.tobytes("png"))).convert("L")
        img = ImageEnhance.Contrast(img).enhance(1.5)
        img = img.filter(ImageFilter.SHARPEN)

        text = pytesseract.image_to_string(
            img,
            lang="eng+hin",
            config="--psm 3"
        ).strip()

    all_text.append("Page " + str(page_number + 1) + "\\n" + text)

print(json.dumps({
    "text": "\\n\\n".join(all_text),
    "pages": len(doc)
}))
`;

function extractPdf(buffer: Buffer): Promise<string> {
  return new Promise((resolve, reject) => {
    const python = spawn("python3", ["-c", pythonCode]);

    let output = "";
    let errorOutput = "";

    python.stdout.on("data", (data) => {
      output += data.toString();
    });

    python.stderr.on("data", (data) => {
      errorOutput += data.toString();
    });

    python.on("error", reject);

    python.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(errorOutput || "PDF OCR failed"));
        return;
      }

      try {
        resolve(output);
      } catch (error) {
        reject(error);
      }
    });

    python.stdin.end(buffer);
  });
}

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
    const output = await extractPdf(buffer);
    const result = JSON.parse(output);
    const fullText = result.text?.trim() ?? "";

    if (!fullText) {
      return NextResponse.json(
        { error: "No readable text found in this PDF." },
        { status: 422 }
      );
    }

    return NextResponse.json({
      text: fullText,
      pages: result.pages,
      fileName: file.name,
    });
  } catch (error) {
    console.error("PDF reading error:", error);

    return NextResponse.json(
      { error: "PDF could not be read. Check Python, PyMuPDF and Tesseract installation." },
      { status: 500 }
    );
  }
}
