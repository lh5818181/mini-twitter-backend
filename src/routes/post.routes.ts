import { Elysia, t } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { JWT_SECRET } from "../config";
import { PostService } from "../services/post.service";

export const postRoutes = new Elysia({ prefix: "/posts" })
  .use(
    jwt({
      name: "jwt",
      secret: JWT_SECRET,
    })
  )
  .get(
    "/",
    ({ query }) => {
      const page = query.page ? parseInt(query.page as string) : 1;
      const search = query.search as string | undefined;
      return PostService.getAll(page, 10, search);
    },
    {
      query: t.Object({
        page: t.Optional(t.String()),
        search: t.Optional(t.String()),
      }),
      detail: { tags: ["Posts"] },
    }
  )
  .guard(
    {
      async beforeHandle({ jwt, set, headers: { authorization } }) {
        if (!authorization) {
          set.status = 401;
          return { error: "Não autorizado: Token não fornecido" };
        }
        const token = authorization.split(" ")[1];

        // Verificar Blacklist
        const { AuthService } = await import("../services/auth.service");
        if (AuthService.isTokenBlacklisted(token)) {
          set.status = 401;
          return { error: "Não autorizado: Este token foi invalidado (logout realizado)" };
        }

        const payload = await jwt.verify(token);
        if (!payload) {
          set.status = 401;
          return { error: "Não autorizado: Token inválido ou expirado" };
        }
      },
    },
    (app) =>
      app
        .post(
          "/",
          async ({ body, jwt, headers: { authorization }, set }) => {
            const token = authorization!.split(" ")[1];
            const payload = (await jwt.verify(token)) as any;

            // Validação simples de tamanho de imagem (base64 ou URL)
            if (body.image && body.image.length > 5 * 1024 * 1024) {
              set.status = 400;
              return { error: "Imagem muito grande: Limite de 5MB" };
            }

            return PostService.create(body.title, body.content, payload.sub, body.image);
          },
          {
            body: t.Object({
              title: t.String({ minLength: 3 }),
              content: t.String({ minLength: 1 }),
              image: t.Optional(t.String()),
            }),
            detail: { tags: ["Posts"] },
          }
        )
        .put(
          "/:id",
          async ({ params: { id }, body, jwt, set, headers: { authorization } }) => {
            const token = authorization!.split(" ")[1];
            const payload = (await jwt.verify(token)) as any;
            const userId = payload.sub;

            const post = PostService.getById(id);

            if (!post) {
              set.status = 404;
              return { error: "Post não encontrado" };
            }

            if (post.authorId.toString() !== userId) {
              set.status = 403;
              return { error: "Acesso negado: Você não é o autor deste post" };
            }

            if (body.image && body.image.length > 5 * 1024 * 1024) {
              set.status = 400;
              return { error: "Imagem muito grande: Limite de 5MB" };
            }

            return PostService.update(id, body.title, body.content, body.image);
          },
          {
            params: t.Object({
              id: t.Numeric(),
            }),
            body: t.Object({
              title: t.String({ minLength: 3 }),
              content: t.String({ minLength: 1 }),
              image: t.Optional(t.String()),
            }),
            detail: { tags: ["Posts"] },
          }
        )
        .delete(
          "/:id",
          async ({ params: { id }, jwt, set, headers: { authorization } }) => {
            const token = authorization!.split(" ")[1];
            const payload = (await jwt.verify(token)) as any;
            const userId = payload.sub;

            const post = PostService.getById(id);

            if (!post) {
              set.status = 404;
              return { error: "Post não encontrado" };
            }

            if (post.authorId.toString() !== userId) {
              set.status = 403;
              return { error: "Acesso negado: Você não é o autor deste post" };
            }

            return PostService.delete(id);
          },
          {
            params: t.Object({
              id: t.Numeric(),
            }),
            detail: { tags: ["Posts"] },
          }
        )
        .post(
          "/:id/like",
          async ({ params: { id }, jwt, headers: { authorization }, set }) => {
            const token = authorization!.split(" ")[1];
            const payload = (await jwt.verify(token)) as any;
            const userId = payload.sub;

            const post = PostService.getById(id);
            if (!post) {
              set.status = 404;
              return { error: "Post não encontrado" };
            }

            return PostService.toggleLike(id, userId);
          },
          {
            params: t.Object({
              id: t.Numeric(),
            }),
            detail: { tags: ["Posts"] },
          }
        )
  );
