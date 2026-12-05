import "dotenv/config";
import { generateReceipt } from "./src/lib/receipt";
import { sendEmail } from "./src/lib/email";

async function main() {
  const pdf = await generateReceipt({
    orderId: "PEDIDO-TESTE",
    paymentId: "PAGAMENTO-TESTE",
    name: "Aluno Teste",
    bundle: "ONLINE",
    amount: 29900,
    paidAt: new Date(),
  });

  await sendEmail({
    to: "robertcruzsm@gmail.com",
    subject: "Antonio Neres - Teste de comprovante",
    text: "Segue o comprovante demonstrativo em anexo.",
    attachments: [
      {
        filename: "comprovante-teste.pdf",
        content: pdf,
        contentType: "application/pdf",
      },
    ],
  });

  console.log("Comprovante enviado.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});