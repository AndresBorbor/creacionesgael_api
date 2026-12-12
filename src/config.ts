// Lee la configuración desde variables de entorno. Ningún secreto vive en el código.

export interface Config {
  port: number;
  dataSource: "supabase" | "memoria";
  supabase?: { url: string; anonKey: string; serviceRoleKey: string };
  adminToken: string;
  corsOrigins: string[];
  trustProxy: number;
}

function required(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`Falta la variable de entorno ${name}. Revisa tu archivo .env`);
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const dataSource = (env.DATA_SOURCE ?? "supabase") as Config["dataSource"];
  if (dataSource !== "supabase" && dataSource !== "memoria") {
    throw new Error('DATA_SOURCE debe ser "supabase" o "memoria"');
  }

  const adminToken = required(env, "ADMIN_API_TOKEN");
  if (adminToken.length < 32) {
    throw new Error("ADMIN_API_TOKEN debe tener al menos 32 caracteres");
  }

  return {
    port: Number(env.PORT ?? 3001),
    dataSource,
    supabase:
      dataSource === "supabase"
        ? {
            url: required(env, "SUPABASE_URL"),
            anonKey: required(env, "SUPABASE_ANON_KEY"),
            serviceRoleKey: required(env, "SUPABASE_SERVICE_ROLE_KEY"),
          }
        : undefined,
    adminToken,
    corsOrigins: (env.CORS_ORIGINS ?? "")
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean),
    trustProxy: Number(env.TRUST_PROXY ?? 0),
  };
}
