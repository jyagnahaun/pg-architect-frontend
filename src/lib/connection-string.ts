// Client-safe helpers (no pg import).
export interface ConnectionInput {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  sslMode: "require" | "disable" | "prefer";
}

export function buildConnectionString(input: ConnectionInput): string {
  const enc = encodeURIComponent;
  return `postgres://${enc(input.username)}:${enc(input.password)}@${input.host}:${input.port}/${enc(
    input.database,
  )}?sslmode=${input.sslMode}`;
}
