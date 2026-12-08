import { db } from "../db";

export class AuthService {
  static async register(name: string, email: string, password: string) {
    // Senhas nunca são armazenadas em texto puro: apenas o hash (Argon2id, padrão do Bun).
    const passwordHash = await Bun.password.hash(password);
    const query = db.prepare(
      "INSERT INTO users (name, email, password) VALUES (?, ?, ?) RETURNING id, name, email"
    );
    return query.get(name, email, passwordHash) as { id: number; name: string; email: string };
  }

  static async login(email: string, password: string) {
    const user = db
      .prepare("SELECT * FROM users WHERE email = ?")
      .get(email) as any;

    if (!user) return null;

    const isValid = await Bun.password.verify(password, user.password);
    if (!isValid) return null;

    return user;
  }

  static blacklistToken(token: string, expiresAt: number) {
    // expiresAt vem do JWT (exp) em segundos
    const date = new Date(expiresAt * 1000).toISOString();
    db.prepare("INSERT OR IGNORE INTO tokens_blacklist (token, expiresAt) VALUES (?, ?)").run(token, date);
  }

  static isTokenBlacklisted(token: string) {
    const result = db.prepare("SELECT id FROM tokens_blacklist WHERE token = ?").get(token);
    return !!result;
  }
}
