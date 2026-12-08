// Configuração central da aplicação.
//
// O segredo JWT NÃO tem valor padrão: a API se recusa a iniciar sem a
// variável de ambiente JWT_SECRET, para que nenhum token seja assinado
// com um segredo conhecido/publicado por engano.

const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret) {
  throw new Error(
    "JWT_SECRET não está definida. Defina a variável de ambiente JWT_SECRET antes de iniciar a API."
  );
}

export const JWT_SECRET = jwtSecret;
