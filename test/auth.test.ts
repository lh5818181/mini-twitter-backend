import { describe, test, expect, afterAll } from "bun:test";
import { AuthService } from "../src/services/auth.service";
import { db } from "../src/db";

const TEST_EMAIL = `teste-hash-${Date.now()}@example.com`;
const TEST_PASSWORD = "senha-secreta-123";

afterAll(() => {
  db.prepare("DELETE FROM users WHERE email = ?").run(TEST_EMAIL);
});

describe("AuthService — hash de senha", () => {
  test("register armazena hash, nunca a senha em texto puro", async () => {
    const user = await AuthService.register("Usuário Teste", TEST_EMAIL, TEST_PASSWORD);
    expect(user.email).toBe(TEST_EMAIL);

    const row = db
      .prepare("SELECT password FROM users WHERE email = ?")
      .get(TEST_EMAIL) as { password: string };
    expect(row.password).not.toBe(TEST_PASSWORD);
    expect(row.password.startsWith("$argon2")).toBe(true); // hash Argon2id (padrão do Bun)
  });

  test("login aceita a senha correta e rejeita a errada", async () => {
    const ok = await AuthService.login(TEST_EMAIL, TEST_PASSWORD);
    expect(ok).not.toBeNull();
    expect(ok.email).toBe(TEST_EMAIL);

    expect(await AuthService.login(TEST_EMAIL, "senha-errada")).toBeNull();
    expect(await AuthService.login("inexistente@example.com", TEST_PASSWORD)).toBeNull();
  });
});

describe("config — JWT_SECRET obrigatório", () => {
  test("a API se recusa a iniciar sem JWT_SECRET", async () => {
    const env = { ...process.env };
    delete env.JWT_SECRET;

    const proc = Bun.spawn(["bun", "src/config.ts"], {
      cwd: import.meta.dir + "/..",
      env,
      stdout: "pipe",
      stderr: "pipe",
    });
    const exitCode = await proc.exited;
    const stderr = await new Response(proc.stderr).text();

    expect(exitCode).not.toBe(0);
    expect(stderr).toContain("JWT_SECRET");
  });
});
