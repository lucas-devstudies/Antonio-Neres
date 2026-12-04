import "dotenv/config";
import { auth } from "./src/lib/auth";
import { prisma } from "./src/lib/prisma";

async function main() {
  const name = process.env.ADMIN_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !email || !password) {
    throw new Error("Credenciais administrativas não informadas.");
  }

  if (password.length < 12) {
    throw new Error("A senha deve conter pelo menos 12 caracteres.");
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    throw new Error("Já existe um usuário com esse e-mail.");
  }

  const result = await auth.api.signUpEmail({
    body: {
      name,
      email,
      password,
    },
  });

  console.log("Administrador criado com sucesso.");
  console.log("ID:", result.user.id);
  console.log("Nome:", result.user.name);
  console.log("E-mail:", result.user.email);
}

main()
  .catch((error) => {
    console.error("Erro ao criar administrador:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });