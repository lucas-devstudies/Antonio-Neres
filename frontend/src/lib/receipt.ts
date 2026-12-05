import { PDFDocument, StandardFonts } from "pdf-lib";

type ReceiptData = {
  orderId: string;
  paymentId: string;
  name: string;
  bundle: string;
  amount: number;
  paidAt: Date;
};

export async function generateReceipt(data: ReceiptData): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]);

  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const supported = new Set(font.getCharacterSet());

  const safeText = (text: string) =>
    Array.from(text.replace(/\s+/g, " "))
      .map(char =>
        supported.has(char.codePointAt(0)!) ? char : "?"
      )
      .join("");

  const amount = (data.amount / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

  const paidAt = data.paidAt.toLocaleString("pt-BR", {
    timeZone: "America/Manaus",
  });

  page.drawText("ANTONIO NERES", {
    x: 50,
    y: 780,
    size: 24,
    font: bold,
  });

  page.drawText("Comprovante de pagamento", {
    x: 50,
    y: 745,
    size: 16,
    font,
  });

  page.drawLine({
    start: { x: 50, y: 725 },
    end: { x: 545, y: 725 },
    thickness: 1,
  });

  const lines = [
    `Cliente: ${data.name.slice(0, 120)}`,
    `Pedido: ${data.orderId}`,
    `Pagamento: ${data.paymentId}`,
    `Pacote: ${data.bundle}`,
    `Valor: ${amount}`,
    `Data: ${paidAt}`,
    "Status: PAGAMENTO APROVADO",
  ];

  lines.forEach((line, index) => {
    page.drawText(safeText(line), {
      x: 50,
      y: 680 - index * 40,
      size: 11,
      font,
      maxWidth: 495,
      lineHeight: 14,
    });
  });

  page.drawText("Documento informativo. Não possui valor fiscal.", {
    x: 50,
    y: 70,
    size: 10,
    font,
  });

  return Buffer.from(await pdf.save());
}