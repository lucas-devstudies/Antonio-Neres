import "dotenv/config";
import { auth } from "./src/lib/auth";
import { prisma } from "./src/lib/prisma";

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password || password.length < 12) {
    throw new Error("Credenciais inválidas.");
  }

  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    throw new Error("Usuário não encontrado.");
  }

  const accounts = await prisma.account.findMany({
    where: {
      userId: user.id,
      providerId: "credential",
    },
    select: { id: true },
  });

  if (accounts.length !== 1) {
    throw new Error("Conta de autenticação inconsistente.");
  }

  const context = await auth.$context;
  const hash = await context.password.hash(password);

  await prisma.$transaction([
    prisma.account.update({
      where: { id: accounts[0].id },
      data: { password: hash },
    }),
    prisma.session.deleteMany({
      where: { userId: user.id },
    }),
  ]);

  console.log("Senha redefinida com sucesso:", user.email);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });